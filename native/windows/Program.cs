using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using System.Drawing;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

internal static class Program {
    [STAThread]
    static void Main() {
        ApplicationConfiguration.Initialize();
        Application.Run(new CoreWindow());
    }
}
internal sealed class CoreWindow : Form {
    const string Origin = "https://core-ai.local";
    readonly WebView2 web = new() { Dock = DockStyle.Fill };
    public CoreWindow() {
        Text = "CORE AI"; Width=1280; Height=800; MinimumSize=new Size(640,480);
        Controls.Add(web); Shown += async (_,_) => {
            try {
                string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"CORE AI","WebView");
                var env = await CoreWebView2Environment.CreateAsync(null,data);
                await web.EnsureCoreWebView2Async(env);
                var core = web.CoreWebView2;
                core.SetVirtualHostNameToFolderMapping("core-ai.local",Path.Combine(AppContext.BaseDirectory,"web"),CoreWebView2HostResourceAccessKind.DenyCors);
                core.Settings.AreHostObjectsAllowed = false;
                core.Settings.IsWebMessageEnabled = false;
                core.Settings.AreDevToolsEnabled = false;
                core.NavigationStarting += (_,e) => {
                    if (!IsCore(e.Uri)) { e.Cancel=true; if (e.IsUserInitiated) OpenLink(e.Uri); }
                };
                core.NewWindowRequested += (_,e) => { e.Handled=true; if(e.IsUserInitiated) OpenLink(e.Uri); };
                core.PermissionRequested += (_,e) => e.State=CoreWebView2PermissionState.Deny;
                core.Navigate(Origin + "/index.html");
            } catch(Exception ex) { MessageBox.Show(this,"CORE AI could not start. Install Microsoft Edge WebView2 Runtime if missing.\n"+ex.Message,"CORE AI",MessageBoxButtons.OK,MessageBoxIcon.Error); }
        };
    }
    static bool IsCore(string uri) => Uri.TryCreate(uri,UriKind.Absolute,out var parsed) && parsed.Scheme=="https" && parsed.Host=="core-ai.local" && parsed.IsDefaultPort && parsed.UserInfo.Length==0;
    static void OpenLink(string uri) {
        if (Uri.TryCreate(uri,UriKind.Absolute,out var parsed) && parsed.Scheme=="https" && parsed.UserInfo.Length==0)
            try { Process.Start(new ProcessStartInfo(uri){UseShellExecute=true}); } catch { }
    }
}
