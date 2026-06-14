#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
调试工具 - 查看Windows窗口信息
用于查找微信窗口的正确名称和类名
"""

import uiautomation as auto
import time


def list_all_windows():
    """列出所有顶层窗口"""
    print("=" * 60)
    print("所有顶层窗口")
    print("=" * 60)

    # 获取所有顶层窗口
    root = auto.GetRootControl()
    windows = []

    def walk(control, depth=0):
        if depth > 0:  # 跳过根控件
            name = control.Name
            class_name = control.ClassName
            if name or class_name:
                windows.append({
                    'name': name,
                    'class_name': class_name,
                    'depth': depth
                })

        # 递归遍历子控件
        for child in control.GetChildren():
            walk(child, depth + 1)

    walk(root)

    # 打印结果
    for win in windows:
        indent = "  " * win['depth']
        print(f"{indent}{win['name'] or '(无名称)'} [{win['class_name'] or '(无类名)'}]")

    print(f"\n共找到 {len(windows)} 个控件")


def find_wechat_window():
    """查找微信窗口"""
    print("\n" + "=" * 60)
    print("查找微信窗口")
    print("=" * 60)

    # 尝试不同的名称
    possible_names = [
        "微信",
        "WeChat",
        "WeChatWindow",
        "WeChatMainWndForPC"
    ]

    for name in possible_names:
        window = auto.WindowControl(Name=name)
        if window.Exists(1):
            print(f"✅ 找到窗口: Name='{name}'")
            print_window_details(window)
            return

    print("❌ 未找到微信窗口")
    print("\n提示：")
    print("  1. 确保微信已启动")
    print("  2. 查看上面的窗口列表，找到微信的实际名称")


def print_window_details(window):
    """打印窗口详细信息"""
    print("\n窗口详细信息:")
    print(f"  名称: {window.Name}")
    print(f"  类名: {window.ClassName}")
    print(f"  可见: {window.IsVisible()}")

    print("\n子控件:")
    for child in window.GetChildren():
        print(f"  - {child.Name} [{child.ClassName}]")


def inspect_control():
    """交互式控件检查"""
    print("\n" + "=" * 60)
    print("控件检查工具")
    print("=" * 60)
    print("\n使用方法:")
    print("  1. 将鼠标指针指向要检查的控件")
    print("  2. 等待5秒钟...")
    print("  3. 程序将显示该控件的信息")

    import pyautogui
    import time

    print("\n请在5秒内将鼠标指向目标控件...")
    time.sleep(5)

    # 获取鼠标位置
    x, y = pyautogui.position()
    print(f"\n鼠标位置: ({x}, {y})")

    # 获取该位置的控件
    control = auto.ControlFromPoint(x, y)
    if control:
        print(f"控件名称: {control.Name}")
        print(f"控件类名: {control.ClassName}")
        print(f"控件类型: {control.ControlTypeName}")
    else:
        print("未找到控件")


def main():
    """主函数"""
    print("=" * 60)
    print("微信窗口调试工具")
    print("=" * 60)
    print("")

    # 列出所有窗口
    list_all_windows()

    # 查找微信窗口
    find_wechat_window()

    # 可选：控件检查
    print("\n是否使用控件检查工具？(y/n): ", end="")
    try:
        choice = input().strip().lower()
        if choice == 'y':
            inspect_control()
    except KeyboardInterrupt:
        print("\n\n已取消")


if __name__ == "__main__":
    try:
        import pyautogui
    except ImportError:
        print("提示：安装 pyautogui 可使用控件检查功能")
        print("运行: pip install pyautogui")

    main()
