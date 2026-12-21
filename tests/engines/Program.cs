using System;
using System.IO;
using System.Text.Json;
using Keyline;

var pack = JsonSerializer.Deserialize<KeylinePack>(File.ReadAllText(args[0]), new JsonSerializerOptions { IncludeFields = true });
void Check(bool ok) { if (!ok) throw new Exception("C# conformance check failed"); }
Check(pack.version == 1);
var cases = JsonDocument.Parse(File.ReadAllText(args[1])).RootElement.GetProperty("cases");
foreach (var item in cases.EnumerateArray())
{
    var profile = pack.Find(item.GetProperty("profile").GetString());
    var input = item.GetProperty("control").GetString();
    var idle = profile.Prompt("equip", input, false, out var alt);
    var down = profile.Prompt("equip", input, true, out _);
    Check(idle >= 0 && down >= 0 && idle != down);
    Check(pack.frames[idle].width > 0 && pack.frames[down].height > 0);
    Check(alt == item.GetProperty("text").GetString());
}
Check(pack.Find("ansi").Prompt("equip", "KeyZ", false, out var fallback) == -1 && fallback.Contains("KeyZ"));
Check(pack.Identify("DualSense") == "dualsense" && pack.Identify("unknown", 0x057e, 0x2069) == "switch-2");
Check(pack.Identify("unknown") == "standard");
Check(KeylinePack.Control("/Keyboard/e") == "KeyE" && KeylinePack.Control("/Gamepad/buttonSouth") == "south");
Console.WriteLine("C# pack reader passed");
