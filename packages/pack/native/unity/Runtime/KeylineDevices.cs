using System;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Keyline
{
    public static class KeylineDevices
    {
        static KeylinePack cached;
        internal static KeylinePack Pack
        {
            get
            {
                if (cached != null) return cached;
                var asset = Resources.Load<TextAsset>("Keyline/keyline");
                if (asset == null) return null;
                var pack = JsonUtility.FromJson<KeylinePack>(asset.text);
                if (pack == null || pack.version != 1 || pack.rules == null) return null;
                return cached = pack;
            }
        }

        [Serializable]
        class DeviceInfo
        {
            public int vendorId = 0;
            public int productId = 0;
        }

        public static string Identify(Gamepad pad)
        {
            if (pad == null || Pack == null) return "standard";
            var description = pad.description;
            DeviceInfo info = null;
            if (!string.IsNullOrEmpty(description.capabilities))
            {
                // A driver can supply a custom capabilities string instead of HID JSON.
                try { info = JsonUtility.FromJson<DeviceInfo>(description.capabilities); }
                catch (ArgumentException) { }
            }
            var name = pad.displayName + " " + description.product + " " + pad.layout;
            return Pack.Identify(name, info?.vendorId ?? 0, info?.productId ?? 0);
        }
    }
}
