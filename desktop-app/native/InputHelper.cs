using System;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Threading;

namespace CostamedInputHelper
{
    internal static class Program
    {
        private const int INPUT_MOUSE = 0;
        private const int INPUT_KEYBOARD = 1;

        private const uint MOUSEEVENTF_MOVE = 0x0001;
        private const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
        private const uint MOUSEEVENTF_LEFTUP = 0x0004;
        private const uint MOUSEEVENTF_RIGHTDOWN = 0x0008;
        private const uint MOUSEEVENTF_RIGHTUP = 0x0010;
        private const uint MOUSEEVENTF_MIDDLEDOWN = 0x0020;
        private const uint MOUSEEVENTF_MIDDLEUP = 0x0040;
        private const uint MOUSEEVENTF_WHEEL = 0x0800;
        private const uint MOUSEEVENTF_HWHEEL = 0x1000;
        private const uint MOUSEEVENTF_VIRTUALDESK = 0x4000;
        private const uint MOUSEEVENTF_ABSOLUTE = 0x8000;

        private const uint KEYEVENTF_EXTENDEDKEY = 0x0001;
        private const uint KEYEVENTF_KEYUP = 0x0002;
        private const uint KEYEVENTF_UNICODE = 0x0004;

        private const int SM_XVIRTUALSCREEN = 76;
        private const int SM_YVIRTUALSCREEN = 77;
        private const int SM_CXVIRTUALSCREEN = 78;
        private const int SM_CYVIRTUALSCREEN = 79;

        private const uint MAPVK_VK_TO_VSC = 0;

        // Low-level hook constants
        private const int WH_KEYBOARD_LL = 13;
        private const int WH_MOUSE_LL = 14;
        private const int WM_KEYDOWN = 0x0100;
        private const int WM_KEYUP = 0x0101;
        private const int WM_SYSKEYDOWN = 0x0104;
        private const int WM_SYSKEYUP = 0x0105;
        private const uint LLKHF_EXTENDED = 0x01;
        private const uint LLKHF_INJECTED = 0x10;
        private const uint LLMHF_INJECTED = 0x01;

        private const int VK_TAB = 0x09;
        private const int VK_ESCAPE = 0x1B;
        private const int VK_SPACE = 0x20;
        private const int VK_SNAPSHOT = 0x2C;
        private const int VK_LWIN = 0x5B;
        private const int VK_RWIN = 0x5C;
        private const int VK_F4 = 0x73;
        private const int VK_LSHIFT = 0xA0;
        private const int VK_RSHIFT = 0xA1;
        private const int VK_LCONTROL = 0xA2;
        private const int VK_RCONTROL = 0xA3;
        private const int VK_LMENU = 0xA4;
        private const int VK_RMENU = 0xA5;

        private static readonly object StdoutLock = new object();

        // Hook state
        private static volatile bool _hookActive = false;
        private static volatile bool _lockLocalInput = false;
        private static int _escTapCount = 0;
        private static long _lastEscTick = 0;
        private static bool _lWinDown = false;
        private static bool _rWinDown = false;
        private static bool _lAltDown = false;
        private static bool _rAltDown = false;
        private static bool _lCtrlDown = false;
        private static bool _rCtrlDown = false;
        private static bool _lShiftDown = false;
        private static bool _rShiftDown = false;
        private static IntPtr _hookHandle = IntPtr.Zero;
        private static IntPtr _mouseHookHandle = IntPtr.Zero;
        private static LowLevelHookProc _hookProcDelegate;
        private static LowLevelHookProc _mouseHookProcDelegate;
        private static uint _hookThreadId = 0;

        private delegate IntPtr LowLevelHookProc(int nCode, IntPtr wParam, IntPtr lParam);

        [StructLayout(LayoutKind.Sequential)]
        private struct MSLLHOOKSTRUCT
        {
            public int ptX;
            public int ptY;
            public uint mouseData;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct KBDLLHOOKSTRUCT
        {
            public uint vkCode;
            public uint scanCode;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct MSG
        {
            public IntPtr hwnd;
            public uint message;
            public IntPtr wParam;
            public IntPtr lParam;
            public uint time;
            public int ptX;
            public int ptY;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct INPUT
        {
            public int type;
            public InputUnion U;
        }

        [StructLayout(LayoutKind.Explicit)]
        private struct InputUnion
        {
            [FieldOffset(0)] public MOUSEINPUT mi;
            [FieldOffset(0)] public KEYBDINPUT ki;
            [FieldOffset(0)] public HARDWAREINPUT hi;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct MOUSEINPUT
        {
            public int dx;
            public int dy;
            public uint mouseData;
            public uint dwFlags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct KEYBDINPUT
        {
            public ushort wVk;
            public ushort wScan;
            public uint dwFlags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct HARDWAREINPUT
        {
            public uint uMsg;
            public ushort wParamL;
            public ushort wParamH;
        }

        [DllImport("user32.dll", SetLastError = true)]
        private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetCursorPos(int X, int Y);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern int GetSystemMetrics(int nIndex);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern uint MapVirtualKey(uint uCode, uint uMapType);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetProcessDPIAware();

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr dpiContext);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelHookProc lpfn, IntPtr hMod, uint dwThreadId);

        [DllImport("sas.dll", SetLastError = true)]
        private static extern void SendSAS(bool asUser);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool UnhookWindowsHookEx(IntPtr hhk);

        [DllImport("user32.dll")]
        private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll")]
        private static extern int GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

        [DllImport("user32.dll")]
        private static extern bool PostThreadMessage(uint idThread, uint Msg, IntPtr wParam, IntPtr lParam);

        [DllImport("kernel32.dll")]
        private static extern uint GetCurrentThreadId();

        [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr GetModuleHandle(string lpModuleName);

        private static void WriteOut(string text)
        {
            lock (StdoutLock)
            {
                Console.WriteLine(text);
                Console.Out.Flush();
            }
        }

        private static void EnableDpiAwareness()
        {
            try
            {
                // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = -4 (Windows 10 1703+)
                if (!SetProcessDpiAwarenessContext(new IntPtr(-4)))
                {
                    SetProcessDPIAware();
                }
            }
            catch
            {
                try { SetProcessDPIAware(); } catch { }
            }
        }

        private static void ResetHookModifiers()
        {
            _lWinDown = false;
            _rWinDown = false;
            _lAltDown = false;
            _rAltDown = false;
            _lCtrlDown = false;
            _rCtrlDown = false;
            _lShiftDown = false;
            _rShiftDown = false;
        }

        private static IntPtr MouseHookCallback(int nCode, IntPtr wParam, IntPtr lParam)
        {
            if (nCode >= 0 && _lockLocalInput)
            {
                var ms = (MSLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(MSLLHOOKSTRUCT));
                // Block physical mouse events while allowing remote SendInput events through
                if ((ms.flags & LLMHF_INJECTED) == 0)
                {
                    return new IntPtr(1);
                }
            }
            return CallNextHookEx(_mouseHookHandle, nCode, wParam, lParam);
        }

        private static IntPtr KeyboardHookCallback(int nCode, IntPtr wParam, IntPtr lParam)
        {
            if (nCode >= 0 && (_hookActive || _lockLocalInput))
            {
                var kb = (KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(KBDLLHOOKSTRUCT));

                // Never intercept our own SendInput injections
                if ((kb.flags & LLKHF_INJECTED) == 0)
                {
                    int msg = wParam.ToInt32();
                    bool isDown = msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN;
                    bool isUp = msg == WM_KEYUP || msg == WM_SYSKEYUP;

                    if (_lockLocalInput)
                    {
                        // Safety escape: 3 rapid Escape presses always unlock local keyboard/mouse
                        if (isDown && (int)kb.vkCode == VK_ESCAPE)
                        {
                            long now = Environment.TickCount;
                            if (now - _lastEscTick < 1200) _escTapCount++;
                            else _escTapCount = 1;
                            _lastEscTick = now;

                            if (_escTapCount >= 3)
                            {
                                _lockLocalInput = false;
                                _escTapCount = 0;
                                WriteOut("LOCK_ESCAPED");
                                return CallNextHookEx(_hookHandle, nCode, wParam, lParam);
                            }
                        }
                        return new IntPtr(1);
                    }

                    if (_hookActive && (isDown || isUp))
                    {
                        int vk = (int)kb.vkCode;
                        int ext = (kb.flags & LLKHF_EXTENDED) != 0 ? 1 : 0;

                        // Update modifier state BEFORE deciding interception
                        bool wasWinDown = _lWinDown || _rWinDown;

                        if (vk == VK_LWIN) _lWinDown = isDown;
                        else if (vk == VK_RWIN) _rWinDown = isDown;
                        else if (vk == VK_LMENU) _lAltDown = isDown;
                        else if (vk == VK_RMENU) _rAltDown = isDown;
                        else if (vk == VK_LCONTROL) _lCtrlDown = isDown;
                        else if (vk == VK_RCONTROL) _rCtrlDown = isDown;
                        else if (vk == VK_LSHIFT) _lShiftDown = isDown;
                        else if (vk == VK_RSHIFT) _rShiftDown = isDown;

                        bool winDown = _lWinDown || _rWinDown || wasWinDown;
                        bool altDown = _lAltDown || _rAltDown;
                        bool ctrlDown = _lCtrlDown || _rCtrlDown;
                        bool shiftDown = _lShiftDown || _rShiftDown;

                        bool shouldIntercept = false;

                        // 1. Windows keys and ANY key pressed while Win key is held (Win+R, Win+E, Win+D, Win+X, Win+I, etc.)
                        if (vk == VK_LWIN || vk == VK_RWIN || winDown)
                        {
                            shouldIntercept = true;
                        }
                        // 2. System Alt shortcuts (Alt+Tab, Alt+F4, Alt+Esc, Alt+Space)
                        else if (altDown && (vk == VK_TAB || vk == VK_F4 || vk == VK_ESCAPE || vk == VK_SPACE))
                        {
                            shouldIntercept = true;
                        }
                        // 3. Ctrl+Shift+Esc (Task Manager)
                        else if (ctrlDown && shiftDown && vk == VK_ESCAPE)
                        {
                            shouldIntercept = true;
                        }
                        // 4. PrintScreen
                        else if (vk == VK_SNAPSHOT)
                        {
                            shouldIntercept = true;
                        }

                        if (shouldIntercept)
                        {
                            WriteOut(string.Format(CultureInfo.InvariantCulture, "HK {0} {1} {2}", isDown ? "D" : "U", vk, ext));
                            // Absorb locally so Windows on the local PC does NOT execute the shortcut
                            return new IntPtr(1);
                        }
                    }
                }
            }

            return CallNextHookEx(_hookHandle, nCode, wParam, lParam);
        }

        private static void StartKeyboardHookThread()
        {
            var thread = new Thread(() =>
            {
                _hookThreadId = GetCurrentThreadId();
                _hookProcDelegate = KeyboardHookCallback;
                _mouseHookProcDelegate = MouseHookCallback;
                IntPtr hMod = GetModuleHandle(null);
                _hookHandle = SetWindowsHookEx(WH_KEYBOARD_LL, _hookProcDelegate, hMod, 0);
                _mouseHookHandle = SetWindowsHookEx(WH_MOUSE_LL, _mouseHookProcDelegate, hMod, 0);

                MSG msg;
                while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0)
                {
                    // Win32 message loop required for low-level hooks
                }

                if (_hookHandle != IntPtr.Zero)
                {
                    UnhookWindowsHookEx(_hookHandle);
                    _hookHandle = IntPtr.Zero;
                }
                if (_mouseHookHandle != IntPtr.Zero)
                {
                    UnhookWindowsHookEx(_mouseHookHandle);
                    _mouseHookHandle = IntPtr.Zero;
                }
            });
            thread.IsBackground = true;
            thread.Start();
        }

        private static void MoveMouseAbsolute(int px, int py)
        {
            int vLeft = GetSystemMetrics(SM_XVIRTUALSCREEN);
            int vTop = GetSystemMetrics(SM_YVIRTUALSCREEN);
            int vWidth = Math.Max(1, GetSystemMetrics(SM_CXVIRTUALSCREEN));
            int vHeight = Math.Max(1, GetSystemMetrics(SM_CYVIRTUALSCREEN));

            int absX = (int)Math.Round(((px - vLeft) * 65535.0) / Math.Max(1, vWidth - 1));
            int absY = (int)Math.Round(((py - vTop) * 65535.0) / Math.Max(1, vHeight - 1));

            if (absX < 0) absX = 0;
            if (absX > 65535) absX = 65535;
            if (absY < 0) absY = 0;
            if (absY > 65535) absY = 65535;

            var input = new INPUT
            {
                type = INPUT_MOUSE,
                U = new InputUnion
                {
                    mi = new MOUSEINPUT
                    {
                        dx = absX,
                        dy = absY,
                        mouseData = 0,
                        dwFlags = MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK,
                        time = 0,
                        dwExtraInfo = IntPtr.Zero
                    }
                }
            };
            SendInput(1, new[] { input }, Marshal.SizeOf(typeof(INPUT)));
            // Keep physical cursor synced for apps that query GetCursorPos directly
            SetCursorPos(px, py);
        }

        private static void MouseButton(int button, bool down)
        {
            uint flag = 0;
            if (button == 0) flag = down ? MOUSEEVENTF_LEFTDOWN : MOUSEEVENTF_LEFTUP;
            else if (button == 1) flag = down ? MOUSEEVENTF_MIDDLEDOWN : MOUSEEVENTF_MIDDLEUP;
            else if (button == 2) flag = down ? MOUSEEVENTF_RIGHTDOWN : MOUSEEVENTF_RIGHTUP;
            else return;

            var input = new INPUT
            {
                type = INPUT_MOUSE,
                U = new InputUnion
                {
                    mi = new MOUSEINPUT
                    {
                        dx = 0,
                        dy = 0,
                        mouseData = 0,
                        dwFlags = flag,
                        time = 0,
                        dwExtraInfo = IntPtr.Zero
                    }
                }
            };
            SendInput(1, new[] { input }, Marshal.SizeOf(typeof(INPUT)));
        }

        private static void MouseWheel(int deltaY, int deltaX)
        {
            if (deltaY != 0)
            {
                var input = new INPUT
                {
                    type = INPUT_MOUSE,
                    U = new InputUnion
                    {
                        mi = new MOUSEINPUT
                        {
                            dx = 0,
                            dy = 0,
                            mouseData = unchecked((uint)deltaY),
                            dwFlags = MOUSEEVENTF_WHEEL,
                            time = 0,
                            dwExtraInfo = IntPtr.Zero
                        }
                    }
                };
                SendInput(1, new[] { input }, Marshal.SizeOf(typeof(INPUT)));
            }

            if (deltaX != 0)
            {
                var input = new INPUT
                {
                    type = INPUT_MOUSE,
                    U = new InputUnion
                    {
                        mi = new MOUSEINPUT
                        {
                            dx = 0,
                            dy = 0,
                            mouseData = unchecked((uint)deltaX),
                            dwFlags = MOUSEEVENTF_HWHEEL,
                            time = 0,
                            dwExtraInfo = IntPtr.Zero
                        }
                    }
                };
                SendInput(1, new[] { input }, Marshal.SizeOf(typeof(INPUT)));
            }
        }

        private static void KeyEvent(ushort vk, bool extended, bool up)
        {
            uint flags = 0;
            if (extended) flags |= KEYEVENTF_EXTENDEDKEY;
            if (up) flags |= KEYEVENTF_KEYUP;

            ushort scan = (ushort)MapVirtualKey(vk, MAPVK_VK_TO_VSC);

            var input = new INPUT
            {
                type = INPUT_KEYBOARD,
                U = new InputUnion
                {
                    ki = new KEYBDINPUT
                    {
                        wVk = vk,
                        wScan = scan,
                        dwFlags = flags,
                        time = 0,
                        dwExtraInfo = IntPtr.Zero
                    }
                }
            };
            SendInput(1, new[] { input }, Marshal.SizeOf(typeof(INPUT)));
        }

        private static void UnicodeChar(int codeUnit)
        {
            if (codeUnit <= 0 || codeUnit > 0xFFFF) return;
            ushort ch = (ushort)codeUnit;

            var inputs = new INPUT[2];
            inputs[0] = new INPUT
            {
                type = INPUT_KEYBOARD,
                U = new InputUnion
                {
                    ki = new KEYBDINPUT
                    {
                        wVk = 0,
                        wScan = ch,
                        dwFlags = KEYEVENTF_UNICODE,
                        time = 0,
                        dwExtraInfo = IntPtr.Zero
                    }
                }
            };
            inputs[1] = new INPUT
            {
                type = INPUT_KEYBOARD,
                U = new InputUnion
                {
                    ki = new KEYBDINPUT
                    {
                        wVk = 0,
                        wScan = ch,
                        dwFlags = KEYEVENTF_UNICODE | KEYEVENTF_KEYUP,
                        time = 0,
                        dwExtraInfo = IntPtr.Zero
                    }
                }
            };
            SendInput(2, inputs, Marshal.SizeOf(typeof(INPUT)));
        }

        private static void Main()
        {
            EnableDpiAwareness();
            StartKeyboardHookThread();
            WriteOut("READY");

            string line;
            while ((line = Console.ReadLine()) != null)
            {
                if (line.Length == 0) continue;
                var parts = line.Split(' ');
                try
                {
                    switch (parts[0])
                    {
                        case "HOOK_ON":
                            ResetHookModifiers();
                            _hookActive = true;
                            break;

                        case "HOOK_OFF":
                            _hookActive = false;
                            ResetHookModifiers();
                            break;

                        case "LOCK_ON":
                            _escTapCount = 0;
                            _lockLocalInput = true;
                            break;

                        case "LOCK_OFF":
                            _lockLocalInput = false;
                            _escTapCount = 0;
                            break;

                        case "SAS":
                            try
                            {
                                SendSAS(false);
                            }
                            catch
                            {
                                // Fallback: Ctrl+Shift+Esc when not running with SAS privilege
                                KeyEvent(0x11, false, false);
                                KeyEvent(0x10, false, false);
                                KeyEvent(0x1B, false, false);
                                KeyEvent(0x1B, false, true);
                                KeyEvent(0x10, false, true);
                                KeyEvent(0x11, false, true);
                            }
                            break;

                        case "M":
                            if (parts.Length >= 3)
                            {
                                int px = int.Parse(parts[1], CultureInfo.InvariantCulture);
                                int py = int.Parse(parts[2], CultureInfo.InvariantCulture);
                                MoveMouseAbsolute(px, py);
                            }
                            break;

                        case "MD":
                            if (parts.Length >= 2)
                                MouseButton(int.Parse(parts[1], CultureInfo.InvariantCulture), true);
                            break;

                        case "MU":
                            if (parts.Length >= 2)
                                MouseButton(int.Parse(parts[1], CultureInfo.InvariantCulture), false);
                            break;

                        case "MW":
                            if (parts.Length >= 3)
                            {
                                int dy = int.Parse(parts[1], CultureInfo.InvariantCulture);
                                int dx = int.Parse(parts[2], CultureInfo.InvariantCulture);
                                MouseWheel(dy, dx);
                            }
                            break;

                        case "KD":
                            if (parts.Length >= 3)
                            {
                                ushort vk = ushort.Parse(parts[1], CultureInfo.InvariantCulture);
                                bool ext = parts[2] == "1";
                                KeyEvent(vk, ext, false);
                            }
                            break;

                        case "KU":
                            if (parts.Length >= 3)
                            {
                                ushort vk = ushort.Parse(parts[1], CultureInfo.InvariantCulture);
                                bool ext = parts[2] == "1";
                                KeyEvent(vk, ext, true);
                            }
                            break;

                        case "CH":
                            if (parts.Length >= 2)
                            {
                                int ch = int.Parse(parts[1], CultureInfo.InvariantCulture);
                                UnicodeChar(ch);
                            }
                            break;

                        case "EXIT":
                            _hookActive = false;
                            _lockLocalInput = false;
                            if (_hookThreadId != 0)
                                PostThreadMessage(_hookThreadId, 0x0012 /* WM_QUIT */, IntPtr.Zero, IntPtr.Zero);
                            return;
                    }
                }
                catch
                {
                    // Ignore malformed single command so helper stays responsive
                }
            }

            _hookActive = false;
            if (_hookThreadId != 0)
                PostThreadMessage(_hookThreadId, 0x0012 /* WM_QUIT */, IntPtr.Zero, IntPtr.Zero);
        }
    }
}
