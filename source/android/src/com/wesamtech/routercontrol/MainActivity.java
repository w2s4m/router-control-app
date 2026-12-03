package com.wesamtech.routercontrol;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Message;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * WESAM Router Control — thin native shell around the single-file web app
 * (assets/index.html). All router traffic from the page is routed through
 * the AndroidBridge so no CORS restrictions apply.
 */
public class MainActivity extends Activity {

    private WebView webView;
    private final ExecutorService executor = Executors.newCachedThreadPool();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);

        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleNavigation(url);
            }
        });

        // Links that try to open a new window (target=_blank, e.g. the
        // update-download link) are routed to the system browser as well.
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog,
                                          boolean isUserGesture, Message resultMsg) {
                WebView popup = new WebView(MainActivity.this);
                popup.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, String url) {
                        handleNavigation(url);
                        v.destroy();
                        return true;
                    }
                });
                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(popup);
                resultMsg.sendToTarget();
                return true;
            }
        });

        webView.loadUrl("file:///android_asset/index.html");
    }

    /** http(s) navigations leave the app and open in the system browser. */
    private boolean handleNavigation(String url) {
        if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (Exception ignored) {
                // No browser available — swallow, stay in the app.
            }
            return true;
        }
        return false;
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        executor.shutdownNow();
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    /**
     * Bridge contract (see ../README.md):
     * JS calls AndroidBridge.request(id, url, bodyString); when the HTTP
     * request finishes we call back
     * window.__onBridgeResponse(id, status, responseText).
     * Network failures call back with status 0 and the error as the body.
     */
    public class AndroidBridge {

        @JavascriptInterface
        public void request(final String id, final String url, final String body) {
            executor.execute(new Runnable() {
                @Override
                public void run() {
                    int status = 0;
                    String text;
                    HttpURLConnection conn = null;
                    try {
                        conn = (HttpURLConnection) new URL(url).openConnection();
                        conn.setRequestMethod("POST");
                        conn.setConnectTimeout(10000);
                        conn.setReadTimeout(15000);
                        conn.setInstanceFollowRedirects(false);
                        conn.setDoOutput(true);
                        conn.setRequestProperty("Content-Type", "application/json");

                        byte[] payload = (body == null ? "" : body)
                                .getBytes(StandardCharsets.UTF_8);
                        conn.setRequestProperty("Content-Length",
                                String.valueOf(payload.length));
                        OutputStream os = conn.getOutputStream();
                        os.write(payload);
                        os.flush();
                        os.close();

                        status = conn.getResponseCode();
                        InputStream is = status >= 400
                                ? conn.getErrorStream()
                                : conn.getInputStream();
                        text = readAll(is);
                    } catch (Exception e) {
                        status = 0;
                        String msg = e.getMessage();
                        text = msg == null ? e.toString() : msg;
                    } finally {
                        if (conn != null) {
                            conn.disconnect();
                        }
                    }

                    final int fStatus = status;
                    final String fText = text;
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (webView == null) {
                                return;
                            }
                            String js = "window.__onBridgeResponse(" + id + ","
                                    + fStatus + ","
                                    + JSONObject.quote(fText) + ")";
                            webView.evaluateJavascript(js, null);
                        }
                    });
                }
            });
        }
    }

    private static String readAll(InputStream is) throws Exception {
        if (is == null) {
            return "";
        }
        BufferedReader reader = new BufferedReader(
                new InputStreamReader(is, StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        char[] buf = new char[4096];
        int n;
        while ((n = reader.read(buf)) != -1) {
            sb.append(buf, 0, n);
        }
        reader.close();
        return sb.toString();
    }
}
