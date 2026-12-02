using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

// Real standalone game window — no browser, no visible localhost.
class NativeApp : Form
{
    WebView2 web;
    Process server;
    int port;

    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try { Application.Run(new NativeApp()); }
        catch (Exception ex) { MessageBox.Show(ex.ToString(), "Five Nights at Jett's — Error", MessageBoxButtons.OK, MessageBoxIcon.Error); }
    }

    NativeApp()
    {
        Text = "Five Nights at Jett's — Horror Edition";
        Width = 1280; Height = 760;
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = System.Drawing.Color.Black;
        try { string ic = Path.Combine(AppContext.BaseDirectory, "jett.ico"); if (File.Exists(ic)) Icon = new System.Drawing.Icon(ic); } catch {}
        FormClosing += (s,e) => { try { if(server!=null && !server.HasExited) server.Kill(); } catch {} };

        string dir = AppContext.BaseDirectory;
        string exe = Path.Combine(dir, "jett-server.exe");
        // search the launch folder, then parent folders, then the common build locations
        if (!File.Exists(exe)) {
            var candidates = new[] {
                Environment.CurrentDirectory,
                dir,
                Path.GetDirectoryName(dir),
                Path.GetDirectoryName(Path.GetDirectoryName(dir)),
                @"C:\Users\RhysC\Downloads\Mods\Jett\dist\FiveNightsAtJetts-Native"
            };
            foreach (var c in candidates) {
                if (string.IsNullOrEmpty(c)) continue;
                string p = Path.Combine(c, "jett-server.exe");
                if (File.Exists(p)) { exe = p; break; }
            }
        }
        if (!File.Exists(exe)) {
            MessageBox.Show("Missing jett-server.exe — keep it in the same folder as this game.\nFolder: " + dir,
                "Five Nights at Jett's", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Load += (s,e) => Close();
            return;
        }

        var l = new System.Net.Sockets.TcpListener(IPAddress.Loopback, 0);
        l.Start(); port = ((IPEndPoint)l.LocalEndpoint).Port; l.Stop();

        var psi = new ProcessStartInfo
        {
            FileName = exe,
            Arguments = port.ToString(),
            WorkingDirectory = Path.GetDirectoryName(exe) ?? dir,
            UseShellExecute = false,
            CreateNoWindow = true,
            WindowStyle = ProcessWindowStyle.Hidden
        };
        try { server = Process.Start(psi); }
        catch (Exception ex) { MessageBox.Show("Could not start game server: " + ex.Message, "Five Nights at Jett's", MessageBoxButtons.OK, MessageBoxIcon.Error); }

        web = new WebView2 { Dock = DockStyle.Fill };
        Controls.Add(web);
        Load += async (s,e) => {
            try {
                await web.EnsureCoreWebView2Async(null);
                // wait for the hidden server to listen
                for (int i=0;i<40;i++) {
                    try { using(var c = new System.Net.Sockets.TcpClient()) { await c.ConnectAsync("127.0.0.1", port); break; } }
                    catch { await System.Threading.Tasks.Task.Delay(150); }
                }
                web.CoreWebView2.Navigate($"http://127.0.0.1:{port}/");
            } catch (Exception ex) {
                MessageBox.Show("WebView2 failed to start: " + ex.Message + "\n\nInstall the WebView2 runtime from Microsoft.", "Five Nights at Jett's", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        };
    }
}
