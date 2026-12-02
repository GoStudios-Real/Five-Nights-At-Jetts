using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;

// Windows GUI app (no console window). Starts the embedded standalone server
// invisibly, then opens the game in the default browser.
class SilentLauncher
{
    [STAThread]
    static void Main()
    {
        string dir = AppContext.BaseDirectory;
        string server = Path.Combine(dir, "jett-server.exe");
        if (File.Exists(server))
        {
            var psi = new ProcessStartInfo
            {
                FileName = server,
                WorkingDirectory = dir,
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden
            };
            Process.Start(psi);
        }
        System.Threading.Thread.Sleep(1500);
        Process.Start(new ProcessStartInfo("http://localhost:3000") { UseShellExecute = true });
    }
}
