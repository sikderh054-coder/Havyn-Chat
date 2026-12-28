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
manifest = manifest.replace(/\s+android:hardwareAccelerated="[^"]*"/g, '');
manifest = manifest.replace(/\s+android:largeHeap="[^"]*"/g, '');
manifest = manifest.replace(
  /<application\b/,
  '<application\n        android:hardwareAccelerated="true"\n        android:largeHeap="true"'
);

if (!manifest.includes('firebase_messaging_auto_init_enabled')) {
  manifest = manifest.replace(
    '</application>',
    '        <meta-data android:name="firebase_messaging_auto_init_enabled" android:value="false" />\n' +
      '        <meta-data android:name="firebase_analytics_collection_enabled" android:value="false" />\n' +
      '    </application>'
  );
}

fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('[harden-android] Updated AndroidManifest.xml (hardwareAccelerated, largeHeap, safe Firebase meta-data)');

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

import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "HavynMainActivity";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        hardenWebView();
    }

    private void hardenWebView() {
        try {
            if (getBridge() == null) return;
            WebView webView = getBridge().getWebView();
            if (webView != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
                } catch (Throwable ignored) {}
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
        } catch (Throwable t) {
            Log.w(TAG, "WebView hardening skipped: " + t.getMessage());
        }
    }
}
`;

fs.writeFileSync(mainActivityPath, hardenedMainActivity, 'utf8');
console.log(`[harden-android] Hardened ${path.relative(rootDir, mainActivityPath)} (package ${packageName})`);
