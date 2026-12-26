// Build-time only. Keep the non-exportable signing key in the current Windows user's key container.
using System;
using System.IO;
using System.Text;
using System.Security.Cryptography;

class SignUpdate
{
    static int Main(string[] args)
    {
        try { return Run(args); }
        catch (Exception error) { Console.Error.WriteLine("Release signing failed: "+error.Message); return 1; }
    }

    static int Run(string[] args)
    {
        bool init = args.Length == 1 && args[0] == "--init";
        if (!init && args.Length != 0) return 2;
        var settings = new CspParameters(24) {
            KeyContainerName = "Box31.Stable.Releases.v1",
            Flags = CspProviderFlags.NoPrompt | (init ? CspProviderFlags.UseNonExportableKey : CspProviderFlags.UseExistingKey)
        };
        using (var key = new RSACryptoServiceProvider(3072, settings))
        {
            key.PersistKeyInCsp = true;
            var pub = Convert.ToBase64String(key.ExportCspBlob(false));
            if (key.KeySize != 3072) throw new CryptographicException("Unexpected key size");
            if (init) { Console.WriteLine(pub); return 0; }
            if (File.ReadAllText("update.pub").Trim() != pub)
                throw new CryptographicException("Update signing key does not match installer");
            var manifest = File.ReadAllBytes("release.json");
            var signature = key.SignData(manifest,"SHA256");
            using (var file = File.Create("Box31.update"))
            {
                file.Write(signature,0,signature.Length);
                file.Write(manifest,0,manifest.Length);
            }
        }
        return 0;
    }
}
