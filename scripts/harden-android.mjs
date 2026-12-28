import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const androidAppDir = path.join(rootDir, 'android', 'app', 'src', 'main');

if (!fs.existsSync(androidAppDir)) {
  console.error(`[harden-android] Missing directory: ${androidAppDir}`);
  process.exit(1);
}

// 1. Harden AndroidManifest.xml with hardwareAccelerated + largeHeap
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
fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('[harden-android] Updated AndroidManifest.xml with hardwareAccelerated & largeHeap');

// 2. Locate and harden MainActivity.java with onRenderProcessGone recovery + renderer priority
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
