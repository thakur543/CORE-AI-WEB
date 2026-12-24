package com.coreai.workspace;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import androidx.webkit.WebViewAssetLoader;

public final class CoreActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView browser;
    private ValueCallback<Uri[]> chooser;
    private final static int FILE_PICK = 9001;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        browser = new WebView(this);
        setContentView(browser);
        WebSettings settings = browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        WebView.setWebContentsDebuggingEnabled(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(browser,false);
        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        browser.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assets.shouldInterceptRequest(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request) {
                Uri uri=request.getUrl();
                if ("https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && uri.getPath()!=null && uri.getPath().startsWith("/assets/")) return false;
                if (request.hasGesture() && "https".equals(uri.getScheme()) && uri.getUserInfo()==null) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW,uri)); } catch(Exception ignored) {}
                }
                return true;
            }
        });
        browser.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest request) { request.deny(); }
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                try { chooser=callback; startActivityForResult(params.createIntent(),FILE_PICK); }
                catch(Exception err){ chooser=null;callback.onReceiveValue(null); }
                return true;
            }
        });
        browser.loadUrl("https://"+HOST+"/assets/index.html");
    }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if (request==FILE_PICK && chooser!=null) {
            chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data)); chooser=null;
        }
    }
    @Override protected void onDestroy() {
        if (chooser!=null) chooser.onReceiveValue(null);
        if (browser!=null) browser.destroy();
        super.onDestroy();
    }
}
