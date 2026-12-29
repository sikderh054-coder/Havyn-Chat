import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const androidRoot = path.join(rootDir, 'android');
const androidAppDir = path.join(androidRoot, 'app', 'src', 'main');

if (!fs.existsSync(androidAppDir)) {
  console.error(`[harden-android] Missing directory: ${androidAppDir}`);
  process.exit(1);
}

// 1. Update android/variables.gradle: minSdkVersion = 24, targetSdkVersion = 34
const variablesGradlePath = path.join(androidRoot, 'variables.gradle');
if (fs.existsSync(variablesGradlePath)) {
  let varsGradle = fs.readFileSync(variablesGradlePath, 'utf8');
  varsGradle = varsGradle.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 24');
  varsGradle = varsGradle.replace(/targetSdkVersion\s*=\s*\d+/, 'targetSdkVersion = 34');
  fs.writeFileSync(variablesGradlePath, varsGradle, 'utf8');
  console.log('[harden-android] Updated android/variables.gradle (minSdkVersion=24, targetSdkVersion=34)');
}

// 2. Harden android/app/build.gradle: ensure minSdkVersion/targetSdkVersion and remove google-services if missing
const appBuildGradlePath = path.join(androidRoot, 'app', 'build.gradle');
const googleServicesPath = path.join(androidRoot, 'app', 'google-services.json');
const hasGoogleServices =
  fs.existsSync(googleServicesPath) && fs.readFileSync(googleServicesPath, 'utf8').trim().length > 2;

if (fs.existsSync(appBuildGradlePath)) {
  let appGradle = fs.readFileSync(appBuildGradlePath, 'utf8');

  // Ensure minSdkVersion 24 & targetSdkVersion 34 in defaultConfig
  appGradle = appGradle.replace(
    /minSdkVersion\s+[^\r\n]+/,
    'minSdkVersion 24'
  );
  if (/targetSdkVersion\s+/.test(appGradle)) {
    appGradle = appGradle.replace(/targetSdkVersion\s+[^\r\n]+/, 'targetSdkVersion 34');
  } else {
    appGradle = appGradle.replace(
      /(minSdkVersion\s+24[^\r\n]*)/,
      '$1\n        targetSdkVersion 34'
    );
  }

  // Remove com.google.gms.google-services plugin if google-services.json is absent
  if (!hasGoogleServices) {
    appGradle = appGradle.replace(
      /try\s*\{\s*def servicesJSON\s*=\s*file\('google-services\.json'\)[\s\S]*?catch\s*\([^)]*\)\s*\{[\s\S]*?\}/g,
      "// google-services plugin skipped because google-services.json is not present"
    );
    appGradle = appGradle.replace(
      /apply\s+plugin:\s*['"]com\.google\.gms\.google-services['"]\s*/g,
      '// removed com.google.gms.google-services\n'
    );
    console.log('[harden-android] Removed com.google.gms.google-services (google-services.json missing)');
  }

  fs.writeFileSync(appBuildGradlePath, appGradle, 'utf8');
  console.log('[harden-android] Updated android/app/build.gradle (minSdkVersion=24, targetSdkVersion=34)');
}

// 3. Harden AndroidManifest.xml with hardwareAccelerated, largeHeap & disable Firebase auto-init crash
const manifestPath = path.join(androidAppDir, 'AndroidManifest.xml');
if (!fs.existsSync(manifestPath)) {
  console.error(`[harden-android] Missing AndroidManifest.xml at ${manifestPath}`);
  process.exit(1);
}

let manifest = fs.readFileSync(manifestPath, 'utf8');

if (!hasGoogleServices && !manifest.includes('xmlns:tools=')) {
  manifest = manifest.replace(
    /<manifest\b/,
    '<manifest xmlns:tools="http://schemas.android.com/tools"'
  );
}

const requiredPermissions = [
  'android.permission.INTERNET',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.WAKE_LOCK',
  'android.permission.VIBRATE',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.USE_FULL_SCREEN_INTENT',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
];

const missingPerms = requiredPermissions.filter(
  (perm) => !manifest.includes(`android:name="${perm}"`)
);
if (missingPerms.length > 0) {
  const permBlock = missingPerms
    .map((perm) => `    <uses-permission android:name="${perm}" />`)
    .join('\n');
  if (manifest.includes('<application')) {
    manifest = manifest.replace('<application', `${permBlock}\n\n    <application`);
  } else {
    manifest = manifest.replace('</manifest>', `${permBlock}\n</manifest>`);
  }
}

manifest = manifest.replace(/\s+android:hardwareAccelerated="[^"]*"/g, '');
manifest = manifest.replace(/\s+android:largeHeap="[^"]*"/g, '');
manifest = manifest.replace(
  /<application\b/,
  '<application\n        android:hardwareAccelerated="true"\n        android:largeHeap="true"'
);

if (!hasGoogleServices && !manifest.includes('com.google.firebase.provider.FirebaseInitProvider')) {
  manifest = manifest.replace(
    '</application>',
    '        <provider android:name="com.google.firebase.provider.FirebaseInitProvider" android:authorities="${applicationId}.firebaseinitprovider" tools:node="remove" />\n    </application>'
  );
}

if (!manifest.includes('firebase_messaging_auto_init_enabled')) {
  manifest = manifest.replace(
    '</application>',
    '        <meta-data android:name="firebase_messaging_auto_init_enabled" android:value="false" />\n' +
      '        <meta-data android:name="firebase_analytics_collection_enabled" android:value="false" />\n' +
      '    </application>'
  );
}

fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('[harden-android] Updated AndroidManifest.xml (permissions, hardwareAccelerated, largeHeap, safe Firebase meta-data)');

// 4. Locate and harden MainActivity.java with onRenderProcessGone recovery + renderer priority
function findMainActivity(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(fullPath);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return fullPath;
    }
  }
  return null;
}

const javaRoot = path.join(androidAppDir, 'java');
const mainActivityPath = findMainActivity(javaRoot);
if (!mainActivityPath) {
  console.error(`[harden-android] Could not locate MainActivity.java under ${javaRoot}`);
  process.exit(1);
}

const originalMainActivity = fs.readFileSync(mainActivityPath, 'utf8');
const pkgMatch = originalMainActivity.match(/package\s+([\w.]+)\s*;/);
const packageName = pkgMatch ? pkgMatch[1] : 'com.havyn.chat';

const hardenedMainActivity = `package ${packageName};

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.WebViewListener;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "HavynMainActivity";
    private static final int REQUEST_RECORD_AUDIO_CODE = 1001;
    private PermissionRequest pendingAudioPermissionRequest = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            EdgeToEdge.enable(this);
        } catch (Exception e) {
            Log.w(TAG, "EdgeToEdge skipped: " + e.getMessage());
        }
        hardenWebView();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_RECORD_AUDIO_CODE && pendingAudioPermissionRequest != null) {
            final PermissionRequest req = pendingAudioPermissionRequest;
            pendingAudioPermissionRequest = null;
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            runOnUiThread(() -> {
                try {
                    if (granted) {
                        req.grant(req.getResources());
                    } else {
                        req.deny();
                    }
                } catch (Exception e) {
                    Log.w(TAG, "Pending WebView audio grant skipped: " + e.getMessage());
                }
            });
        }
    }

    private void hardenWebView() {
        try {
            if (getBridge() == null) return;
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                try {
                    webView.addJavascriptInterface(new HavynNativeBridge(), "HavynNative");
                } catch (Exception ignored) {}
                try {
                    webView.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
                        @Override
                        public void onPermissionRequest(final PermissionRequest request) {
                            try {
                                if (request == null) return;
                                boolean wantsAudio = false;
                                String[] resources = request.getResources();
                                if (resources != null) {
                                    for (String res : resources) {
                                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                                            wantsAudio = true;
                                            break;
                                        }
                                    }
                                }
                                if (wantsAudio) {
                                    if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                                            == PackageManager.PERMISSION_GRANTED) {
                                        runOnUiThread(() -> {
                                            try {
                                                request.grant(request.getResources());
                                            } catch (Exception e) {
                                                Log.w(TAG, "Audio request.grant failed: " + e.getMessage());
                                            }
                                        });
                                    } else {
                                        pendingAudioPermissionRequest = request;
                                        ActivityCompat.requestPermissions(
                                            MainActivity.this,
                                            new String[]{Manifest.permission.RECORD_AUDIO},
                                            REQUEST_RECORD_AUDIO_CODE
                                        );
                                    }
                                    return;
                                }
                                super.onPermissionRequest(request);
                            } catch (Exception e) {
                                Log.w(TAG, "onPermissionRequest handled safely: " + e.getMessage());
                            }
                        }
                    });
                } catch (Exception e) {
                    Log.w(TAG, "BridgeWebChromeClient wrap skipped: " + e.getMessage());
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    try {
                        webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
                    } catch (Exception ignored) {}
                }
            }
            getBridge().addWebViewListener(new WebViewListener() {
                @Override
                public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                    boolean didCrash = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && detail != null && detail.didCrash();
                    Log.w(TAG, "WebView render process gone (didCrash=" + didCrash + "); recovering cleanly");
                    runOnUiThread(() -> {
                        if (!isFinishing() && !isDestroyed()) {
                            recreate();
                        }
                    });
                    return true;
                }
            });
        } catch (Exception t) {
            Log.w(TAG, "WebView hardening skipped: " + t.getMessage());
        }
    }

    private final class HavynNativeBridge {
        @JavascriptInterface
        public boolean isFirebaseInitialized() {
            try {
                Class<?> firebaseAppClass = Class.forName("com.google.firebase.FirebaseApp");
                Object appsObj = firebaseAppClass.getMethod("getApps", Context.class)
                    .invoke(null, MainActivity.this);
                if (appsObj instanceof List<?>) {
                    return !((List<?>) appsObj).isEmpty();
                }
                return false;
            } catch (Throwable ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public void requestIgnoreBatteryOptimizations() {
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                        String pkg = getPackageName();
                        if (pm != null && !pm.isIgnoringBatteryOptimizations(pkg)) {
                            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                            intent.setData(Uri.parse("package:" + pkg));
                            startActivity(intent);
                        } else {
                            Intent intent = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                            startActivity(intent);
                        }
                    }
                } catch (Exception ignored) {
                    try {
                        Intent fallback = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                        fallback.setData(Uri.parse("package:" + getPackageName()));
                        startActivity(fallback);
                    } catch (Exception ignored2) {}
                }
            });
        }
    }
}
`;

fs.writeFileSync(mainActivityPath, hardenedMainActivity, 'utf8');
console.log(`[harden-android] Hardened ${path.relative(rootDir, mainActivityPath)} (package ${packageName})`);
