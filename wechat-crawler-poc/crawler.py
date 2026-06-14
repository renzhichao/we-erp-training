#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
微信聊天记录采集器 - 核心采集脚本
基于 uiautomation2 实现
"""

import sys
import time
import json
import re
from datetime import datetime
from pathlib import Path
from typing import Optional, List, Dict, Any

# 尝试导入 uiautomation2
try:
    import uiautomation as auto
except ImportError:
    print("❌ 未找到 uiautomation2 库")
    print("请运行: pip install uiautomation2")
    sys.exit(1)

# 导入配置
try:
    import config
except ImportError:
    print("❌ 未找到 config.py 文件")
    print("请确保在项目根目录运行此脚本")
    sys.exit(1)

# 导入工具模块
from utils.logger import Logger
from utils.parser import MessageParser


class WeChatCrawler:
    """微信聊天记录采集器"""

    def __init__(self):
        """初始化采集器"""
        self.logger = Logger()
        self.parser = MessageParser()
        self.wechat_window = None
        self.messages = []
        self.target_contact = config.TARGET_CONTACT
        self.start_date = config.START_DATE
        self.end_date = config.END_DATE

    def run(self) -> bool:
        """执行采集流程"""
        try:
            self.logger.info("=" * 50)
            self.logger.info("微信聊天记录采集器启动")
            self.logger.info("=" * 50)
            self.logger.info(f"目标联系人: {self.target_contact}")
            self.logger.info(f"日期范围: {self.start_date} 至 {self.end_date}")
            self.logger.info("")

            # 步骤1: 查找微信窗口
            if not self._find_wechat_window():
                return False

            # 步骤2: 打开目标联系人
            if not self._open_contact():
                return False

            # 步骤3: 打开聊天记录页面
            if not self._open_chat_history():
                return False

            # 步骤4: 采集聊天记录
            if not self._collect_messages():
                return False

            # 步骤5: 保存结果
            self._save_results()

            self.logger.info("")
            self.logger.info("=" * 50)
            self.logger.info("✅ 采集完成！")
            self.logger.info(f"共采集 {len(self.messages)} 条消息")
            self.logger.info("=" * 50)

            return True

        except Exception as e:
            self.logger.error(f"采集过程中发生错误: {e}")
            import traceback
            self.logger.debug(traceback.format_exc())
            return False

    def _find_wechat_window(self) -> bool:
        """查找微信主窗口"""
        self.logger.info("🔍 正在查找微信窗口...")

        # 尝试查找中文版微信
        self.wechat_window = auto.WindowControl(
            Name="微信",
            ClassName="WeChatMainWndForPC"
        )

        if not self.wechat_window.Exists(config.WINDOW_TIMEOUT):
            # 尝试查找英文版微信
            self.wechat_window = auto.WindowControl(
                Name="WeChat",
                ClassName="WeChatMainWndForPC"
            )

        if not self.wechat_window.Exists(config.WINDOW_TIMEOUT):
            self.logger.error("❌ 未找到微信窗口")
            self.logger.error("请确保：")
            self.logger.error("  1. 微信PC客户端已启动")
            self.logger.error("  2. 微信已登录")
            return False

        # 激活窗口
        self.wechat_window.SetActive()
        time.sleep(1)

        self.logger.info("✅ 找到微信窗口")
        return True

    def _open_contact(self) -> bool:
        """打开目标联系人聊天窗口"""
        self.logger.info(f"🔍 正在查找联系人: {self.target_contact}")

        try:
            # 方法1: 使用搜索框
            search_box = self.wechat_window.EditControl(Name="搜索")
            if search_box.Exists(config.CONTROL_TIMEOUT):
                self.logger.debug("使用搜索框查找联系人")
                search_box.Click()
                time.sleep(0.5)
                search_box.SendKeys(self.target_contact)
                time.sleep(1)

                # 按回车打开聊天
                import uiautomation.uiautomation as ua
                ua.SendKeys(ua.Keys.VK_ENTER)
                time.sleep(1)

                self.logger.info(f"✅ 已打开联系人: {self.target_contact}")
                return True

            # 方法2: 从聊天列表中查找
            self.logger.debug("尝试从聊天列表查找联系人")
            contact_item = self.wechat_window.ListControl().GetChildren()
            for item in contact_item:
                if self.target_contact in item.Name:
                    item.Click()
                    time.sleep(1)
                    self.logger.info(f"✅ 已打开联系人: {self.target_contact}")
                    return True

            self.logger.error(f"❌ 未找到联系人: {self.target_contact}")
            return False

        except Exception as e:
            self.logger.error(f"打开联系人时发生错误: {e}")
            return False

    def _open_chat_history(self) -> bool:
        """打开聊天记录页面"""
        self.logger.info("🔍 正在打开聊天记录页面...")

        try:
            # 点击聊天窗口菜单按钮（右上角 ...）
            menu_button = self.wechat_window.ButtonControl(
                Name="..."
            )

            if not menu_button.Exists(config.CONTROL_TIMEOUT):
                # 尝试其他可能的名称
                menu_button = self.wechat_window.ButtonControl(
                    Name="更多"
                )

            if menu_button.Exists(config.CONTROL_TIMEOUT):
                menu_button.Click()
                time.sleep(0.5)

                # 查找"查看聊天记录"按钮
                history_button = auto.WindowControl().ButtonControl(
                    Name="查看聊天记录"
                )

                if history_button.Exists(config.CONTROL_TIMEOUT):
                    history_button.Click()
                    time.sleep(1)
                    self.logger.info("✅ 聊天记录页面已打开")
                    return True

            self.logger.error("❌ 未找到'查看聊天记录'按钮")
            return False

        except Exception as e:
            self.logger.error(f"打开聊天记录时发生错误: {e}")
            return False

    def _collect_messages(self) -> bool:
        """采集聊天记录"""
        self.logger.info("📖 开始采集聊天记录...")
        self.logger.info("")

        try:
            # 查找聊天记录列表控件
            history_window = auto.WindowControl(Name="聊天记录")
            if not history_window.Exists(config.CONTROL_TIMEOUT):
                self.logger.error("❌ 未找到聊天记录窗口")
                return False

            history_list = history_window.ListControl()
            if not history_list.Exists(config.CONTROL_TIMEOUT):
                self.logger.error("❌ 未找到聊天记录列表")
                return False

            # 开始滚动读取
            scroll_count = 0
            error_count = 0
            last_message_count = 0

            while scroll_count < config.MAX_SCROLLS:
                # 读取当前可见的消息项
                message_items = history_list.GetChildren()

                for item in message_items:
                    try:
                        message = self.parser.parse_message_item(item)
                        if message and not self._message_exists(message):
                            self.messages.append(message)

                            # 批量保存
                            if len(self.messages) % config.MESSAGE_BATCH_SIZE == 0:
                                self._save_intermediate_results()
                                self.logger.info(f"📖 已读取 {len(self.messages)} 条消息...")

                    except Exception as e:
                        error_count += 1
                        self.logger.debug(f"解析消息失败: {e}")
                        if error_count >= config.MAX_CONSECUTIVE_ERRORS:
                            self.logger.error("连续错误过多，停止采集")
                            return False

                # 检查是否有新消息
                if len(self.messages) == last_message_count:
                    scroll_count += 1
                else:
                    scroll_count = 0
                    last_message_count = len(self.messages)

                # 滚动到顶部加载更多消息
                history_list.SendKeys("{Home}")
                time.sleep(config.SCROLL_DELAY)

            self.logger.info("✅ 聊天记录采集完成")
            return True

        except Exception as e:
            self.logger.error(f"采集聊天记录时发生错误: {e}")
            return False

    def _message_exists(self, message: Dict) -> bool:
        """检查消息是否已存在"""
        for existing in self.messages:
            if (existing.get("time") == message.get("time") and
                existing.get("content") == message.get("content")):
                return True
        return False

    def _save_results(self):
        """保存采集结果"""
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")

        # 保存为JSON
        output_file = Path(f"output/chat_history_{timestamp}.json")
        output_file.parent.mkdir(parents=True, exist_ok=True)

        result = {
            "target_contact": self.target_contact,
            "date_range": {
                "start": self.start_date,
                "end": self.end_date
            },
            "total_messages": len(self.messages),
            "messages": self.messages,
            "metadata": {
                "collected_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                "version": "1.0.0"
            }
        }

        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)

        self.logger.info(f"💾 结果已保存到: {output_file}")

        # 可选：上传到ERP
        if config.ENABLE_ERP_UPLOAD and config.ERP_API_TOKEN:
            self._upload_to_erp(output_file)

    def _save_intermediate_results(self):
        """保存中间结果"""
        if not config.SAVE_INTERMEDIATE_RESULTS:
            return

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_file = Path(f"output/chat_history_intermediate_{timestamp}.json")

        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(self.messages, f, ensure_ascii=False, indent=2)

    def _upload_to_erp(self, file_path: Path):
        """上传到ERP系统"""
        try:
            import requests

            self.logger.info("📤 正在上传到ERP系统...")

            headers = {
                "Authorization": f"Bearer {config.ERP_API_TOKEN}",
                "Content-Type": "application/json"
            }

            with open(file_path, "r", encoding="utf-8") as f:
                data = json.load(f)

            response = requests.post(
                config.ERP_API_URL,
                headers=headers,
                json=data,
                timeout=30
            )

            if response.status_code == 200:
                self.logger.info("✅ 上传成功")
            else:
                self.logger.error(f"❌ 上传失败: {response.text}")

        except Exception as e:
            self.logger.error(f"上传到ERP时发生错误: {e}")


def main():
    """主函数"""
    # 用户确认
    if config.REQUIRE_USER_CONFIRMATION:
        print("=" * 50)
        print("微信聊天记录采集器")
        print("=" * 50)
        print(f"目标联系人: {config.TARGET_CONTACT}")
        print(f"日期范围: {config.START_DATE} 至 {config.END_DATE}")
        print("")
        print("⚠️  请确保：")
        print("  1. 微信PC客户端已启动并登录")
        print("  2. 聊天窗口已打开")
        print("  3. 采集过程中请勿操作微信")
        print("")
        response = input("确认开始采集？(yes/no): ").strip().lower()
        if response not in ["yes", "y"]:
            print("已取消")
            return

    # 运行采集器
    crawler = WeChatCrawler()
    success = crawler.run()

    # 等待用户查看结果
    input("\n按 Enter 键退出...")


if __name__ == "__main__":
    main()
