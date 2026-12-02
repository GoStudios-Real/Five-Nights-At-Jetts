using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;

class Launcher
{
    [STAThread]
    static void Main(string[] args)
    {
        string dir = AppContext.BaseDirectory;
        string server = Path.Combine(dir, "server", "index.js");
        if (!File.Exists(server))
        {
            Console.WriteLine("Five Nights at Jett's: server files not found next to the exe.");
            Console.WriteLine("Press any key to exit.");
            Console.ReadKey();
            return;
        }

        var psi = new ProcessStartInfo
        {
            FileName = "cmd.exe",
            Arguments = "/c \"cd /d \"" + dir + "\" && node server/index.js\"",
            UseShellExecute = false,
            CreateNoWindow = false
        };
        Process.Start(psi);
        System.Threading.Thread.Sleep(1500);
        Process.Start(new ProcessStartInfo("http://localhost:3000") { UseShellExecute = true });
    }
}
