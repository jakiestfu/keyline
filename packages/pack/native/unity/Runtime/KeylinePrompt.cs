using System;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UI;

namespace Keyline
{
    [RequireComponent(typeof(RectTransform))]
    public class KeylinePrompt : MonoBehaviour
    {
        [SerializeField] InputActionReference action;
        public PlayerInput player;
        public string actionId = "equip";
        public string profile;
        public bool followInput = true;
        public Text fallback;
        public string Description { get; private set; }
        public event Action<string> DescriptionChanged;
        public InputActionReference Action
        {
            get => action;
            set { action = value; if (isActiveAndEnabled) Refresh(); }
        }

        protected static KeylinePack Pack;
        protected string Current;
        RawImage image;
        AspectRatioFitter aspect;
        InputDevice active;
        int last = -2;

        protected virtual void OnEnable()
        {
            if (image == null)
            {
                // Fit a child inside the caller's rectangle without changing the host layout.
                var child = new GameObject("Keyline artwork", typeof(RectTransform), typeof(RawImage), typeof(AspectRatioFitter));
                child.transform.SetParent(transform, false);
                image = child.GetComponent<RawImage>();
                image.raycastTarget = false;
                aspect = child.GetComponent<AspectRatioFitter>();
                aspect.aspectMode = AspectRatioFitter.AspectMode.FitInParent;
            }
            last = -2;
            Pack = KeylineDevices.Pack;
            if (Pack?.profiles == null || Pack.profiles.Length == 0)
            {
                Debug.LogError("Missing or unsupported Keyline pack", this);
                enabled = false;
                return;
            }
            Current = Pack.profiles[0].id;
            InputSystem.onActionChange += Changed;
            InputSystem.onDeviceChange += DeviceChanged;
            Refresh();
        }

        protected virtual void OnDisable()
        {
            if (image != null) image.enabled = false;
            if (fallback != null) fallback.enabled = false;
            InputSystem.onActionChange -= Changed;
            InputSystem.onDeviceChange -= DeviceChanged;
        }

        protected InputAction Resolve(string id)
        {
            if (id == actionId && action != null && action.action != null)
                return player == null ? action.action : player.actions?.FindAction(action.action.id.ToString());
            return player == null ? null : player.actions?.FindAction(id);
        }

        protected string Binding(string id, bool keyboard)
        {
            var source = Resolve(id);
            if (source == null || !followInput) return null;
            // controls is already resolved against binding overrides, masks and paired devices.
            foreach (var control in source.controls)
                if (keyboard ? control.device is Keyboard : control.device is Gamepad)
                    return KeylinePack.Control(control.path);
            return "Unbound";
        }

        bool Owns(InputDevice device)
        {
            if (player == null) return true;
            foreach (var paired in player.devices) if (paired == device) return true;
            return false;
        }

        void SelectDevice(InputDevice device)
        {
            active = device;
            if (device is Keyboard) { Current = Pack.Keyboard; return; }
            Current = KeylineDevices.Identify(device as Gamepad);
        }

        void Changed(object obj, InputActionChange change)
        {
            if (!followInput) return;
            if (change == InputActionChange.BoundControlsChanged || change == InputActionChange.ActionMapEnabled)
            {
                Refresh();
                return;
            }
            if (!(obj is InputAction source)) return;
            if (change == InputActionChange.ActionPerformed || change == InputActionChange.ActionStarted)
            {
                var input = source.activeControl;
                if (input == null || !(input.device is Keyboard || input.device is Gamepad)
                    || !Owns(input.device) || input.EvaluateMagnitude() < 0.25f) return;
                if (active != input.device) SelectDevice(input.device);
                else if (source != Resolve(actionId)) return;
                Refresh();
            }
            else if (change == InputActionChange.ActionCanceled && source == Resolve(actionId))
                Refresh();
        }

        void DeviceChanged(InputDevice device, InputDeviceChange change)
        {
            if (!followInput || device != active || (change != InputDeviceChange.Disconnected && change != InputDeviceChange.Removed)) return;
            active = null;
            Current = Pack.Keyboard ?? "standard";
            Refresh();
        }

        void OnApplicationFocus(bool focused)
        {
            if (!followInput || focused || Pack == null || !isActiveAndEnabled) return;
            var selected = Pack.Find(string.IsNullOrEmpty(profile) ? Current : profile);
            if (selected != null) Draw(selected, Binding(actionId, selected.keyboard), false);
        }

        public void Refresh()
        {
            var selected = Pack?.Find(string.IsNullOrEmpty(profile) ? Current : profile);
            if (selected == null) { Display(-1, actionId); return; }
            var source = Resolve(actionId);
            Draw(selected, Binding(actionId, selected.keyboard), followInput && source != null && source.IsPressed());
        }

        public void ShowInput(string profileId, string inputId, bool pressed = false)
        {
            Current = profileId;
            var selected = Pack.Find(string.IsNullOrEmpty(profile) ? Current : profile);
            if (selected == null) Display(-1, actionId);
            else Draw(selected, inputId, pressed);
        }

        protected virtual void Draw(KeylinePack.Profile selected, string control, bool down)
        {
            int frame = selected.Prompt(actionId, control, down, out string text);
            Display(frame, text);
        }

        protected void Display(int index, string text)
        {
            if (index != last)
            {
                last = index;
                image.enabled = index >= 0;
                if (index >= 0)
                {
                    var f = Pack.frames[index];
                    var atlas = Resources.Load<Texture2D>("Keyline/" + Pack.pages[f.page]);
                    image.texture = atlas;
                    var size = Pack.sizes[f.page];
                    image.uvRect = new Rect((float)f.x / size.width, 1f - (float)(f.y+f.height) / size.height,
                        (float)f.width / size.width, (float)f.height / size.height);
                    aspect.aspectRatio = (float)f.width / f.height;
                }
            }
            if (index < 0 && fallback == null)
            {
                fallback = new GameObject("Control description", typeof(RectTransform), typeof(Text)).GetComponent<Text>();
                fallback.transform.SetParent(transform, false);
                fallback.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
                fallback.supportRichText = false;
                fallback.raycastTarget = false;
                fallback.alignment = TextAnchor.MiddleCenter;
                fallback.rectTransform.anchorMin = Vector2.zero;
                fallback.rectTransform.anchorMax = Vector2.one;
                fallback.rectTransform.sizeDelta = Vector2.zero;
            }
            if (fallback != null) { fallback.enabled = index < 0; fallback.text = text; }
            if (Description == text) return;
            Description = text;
            DescriptionChanged?.Invoke(text);
        }
    }
}
