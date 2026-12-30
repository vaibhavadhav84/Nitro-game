using System;
using System.IO;
using System.Text.Json;
using ApexTide;

class Program
{
    static void Main()
    {
        string config = File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Fleet.json"));
        var fleet = JsonSerializer.Deserialize<Fleet>(config, new JsonSerializerOptions { IncludeFields = true });
        Checks.Run(fleet, Console.WriteLine);
    }
}
