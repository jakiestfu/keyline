using System;
using System.Text.RegularExpressions;

namespace Keyline
{
    // Field-only records also work with Unity's JsonUtility.
    [Serializable]
    public sealed class KeylinePack
    {
        [Serializable] public class Size { public int width, height; }
        [Serializable] public class Frame { public int page, x, y, width, height; }
        [Serializable] public class Rule { public string profile, pattern, vendor; public string[] hardware; }
        [Serializable] public class Entry
        {
            public string id, label, alt, kind;
            public string[] inputs;
            public int idle, pressed;
        }
        [Serializable] public class Profile
        {
            public string id, alt;
            public bool keyboard;
            public int diagram;
            public Entry[] actions, glyphs, bindings;

            public int Prompt(string action, string control, bool down, out string description)
            {
                var entry = Array.Find(actions, item => item.id == action);
                var label = entry?.label ?? action;
                if (!string.IsNullOrEmpty(control) && (entry == null || Array.IndexOf(entry.inputs, control) < 0))
                    entry = Array.Find(glyphs, item => item.id == control);
                description = label + (entry != null ? " — " + entry.alt :
                    string.IsNullOrEmpty(control) ? "" : " — " + control);
                return entry == null ? -1 : down ? entry.pressed : entry.idle;
            }
        }

        public int version, scale;
        public Profile[] profiles;
        public Rule[] rules;
        public Frame[] frames;
        public string[] pages;
        public Size[] sizes;

        public Profile Find(string id) => Array.Find(profiles, p => p.id == id);
        public string Keyboard => Array.Find(profiles, p => p.keyboard)?.id;

        public string Identify(string name, int vendor = 0, int product = 0)
        {
            var pair = $"{vendor:x4}:{product:x4}";
            foreach (var rule in rules)
                if (Array.IndexOf(rule.hardware, pair) >= 0) return rule.profile;
            foreach (var rule in rules)
                if (rule.vendor == vendor.ToString("x4") || !string.IsNullOrEmpty(rule.pattern) && Regex.IsMatch(name ?? "", rule.pattern,
                    RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)) return rule.profile;
            return "standard";
        }

        public static string Control(string path)
        {
            if (string.IsNullOrEmpty(path)) return "Unbound";
            var key = path.Substring(path.LastIndexOf('/') + 1);
            if (key.Length == 1 && char.IsLetter(key[0])) return "Key" + key.ToUpperInvariant();
            if (key.Length == 1 && char.IsDigit(key[0])) return "Digit" + key;
            switch (key)
            {
                case "buttonSouth": return "south";
                case "buttonNorth": return "north";
                case "buttonEast": return "east";
                case "buttonWest": return "west";
                case "leftShoulder": return "lb";
                case "rightShoulder": return "rb";
                case "leftTrigger": return "lt";
                case "rightTrigger": return "rt";
                case "leftStick": case "leftStickPress": return "ls";
                case "rightStick": case "rightStickPress": return "rs";
                case "leftShift": return "ShiftLeft";
                case "rightShift": return "ShiftRight";
                case "leftCtrl": return "ControlLeft";
                case "rightCtrl": return "ControlRight";
                case "leftAlt": return "AltLeft";
                case "rightAlt": return "AltRight";
                case "leftMeta": return "MetaLeft";
                case "rightMeta": return "MetaRight";
                case "upArrow": return "ArrowUp";
                case "downArrow": return "ArrowDown";
                case "leftArrow": return "ArrowLeft";
                case "rightArrow": return "ArrowRight";
                case "up": case "down": case "left": case "right":
                case "start": case "select": return key;
                default: return key.Length == 0 ? path : char.ToUpperInvariant(key[0]) + key.Substring(1);
            }
        }
    }
}
