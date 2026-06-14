#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
消息解析工具模块
"""

import re
from datetime import datetime
from typing import Dict, Optional, Any
import uiautomation as auto

try:
    import config
except ImportError:
    class Config:
        MESSAGE_TYPE_MAPPING = {}
        TIME_PARSE_MODE = "auto"
    config = Config()


class MessageParser:
    """聊天消息解析器"""

    # 时间格式模式
    TIME_PATTERNS = [
        r'(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})',  # 2024-01-01 10:00:00
        r'(\d{4}/\d{2}/\d{2}\s+\d{2}:\d{2}:\d{2})',  # 2024/01/01 10:00:00
        r'(\d{2}:\d{2})',  # 10:00
    ]

    def __init__(self):
        """初始化解析器"""
        self.message_type_mapping = config.MESSAGE_TYPE_MAPPING

    def parse_message_item(self, item) -> Optional[Dict[str, Any]]:
        """
        解析单条消息项
        :param item: UI自动化控件对象
        :return: 解析后的消息字典
        """
        try:
            # 提取控件文本
            texts = self._extract_texts(item)
            if not texts:
                return None

            # 解析时间
            time_str = self._parse_time(texts[0])
            if not time_str:
                return None

            # 解析发送人和内容
            sender = texts[1] if len(texts) > 1 else "未知"
            content = texts[2] if len(texts) > 2 else ""

            # 检测消息类型
            msg_type = self._detect_message_type(item, content)

            # 构建消息对象
            message = {
                "time": time_str,
                "sender": sender,
                "content": content,
                "type": msg_type
            }

            return message

        except Exception as e:
            return None

    def _extract_texts(self, item) -> Optional[list]:
        """从控件中提取所有文本"""
        try:
            texts = []
            text_controls = item.GetChildren()

            for control in text_controls:
                if isinstance(control, auto.TextControl):
                    text = control.GetWindowText()
                    if text and text.strip():
                        texts.append(text.strip())

            return texts if texts else None

        except Exception:
            return None

    def _parse_time(self, time_str: str) -> Optional[str]:
        """
        解析时间字符串
        :param time_str: 时间字符串
        :return: 标准化的时间字符串
        """
        # 尝试各种时间格式
        for pattern in self.TIME_PATTERNS:
            match = re.search(pattern, time_str)
            if match:
                time_text = match.group(1)
                try:
                    # 尝试解析时间
                    if ":" in time_text and len(time_text) > 5:
                        # 包含日期和时间的格式
                        return time_text
                    else:
                        # 只有时间的格式，添加当前日期
                        today = datetime.now().strftime("%Y-%m-%d")
                        return f"{today} {time_text}"
                except Exception:
                    continue

        # 如果无法解析，返回当前时间
        if config.TIME_PARSE_MODE == "loose":
            return datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        return None

    def _detect_message_type(self, item, content: str) -> str:
        """
        检测消息类型
        :param item: UI控件
        :param content: 消息内容
        :return: 消息类型
        """
        # 检查是否包含特殊标记
        for marker, msg_type in self.message_type_mapping.items():
            if marker in content:
                return msg_type

        # 检查是否有图片控件
        try:
            if item.ImageControl():
                # 进一步判断图片类型
                image_name = item.ImageControl().Name
                if "[图片]" in image_name or "[图片]" in content:
                    return "image"
                elif "[表情]" in image_name or "[表情]" in content:
                    return "emoji"
        except Exception:
            pass

        # 默认为文本消息
        return "text"

    def validate_message(self, message: Dict[str, Any]) -> bool:
        """
        验证消息对象的有效性
        :param message: 消息对象
        :return: 是否有效
        """
        # 检查必需字段
        required_fields = ["time", "sender", "content", "type"]
        for field in required_fields:
            if field not in message:
                return False

        # 检查内容是否为空
        if not message.get("content") and message.get("type") == "text":
            return False

        return True

    def normalize_message(self, message: Dict[str, Any]) -> Dict[str, Any]:
        """
        标准化消息对象
        :param message: 原始消息
        :return: 标准化后的消息
        """
        # 去除首尾空格
        for key in ["sender", "content"]:
            if key in message and isinstance(message[key], str):
                message[key] = message[key].strip()

        # 规范化消息类型
        if "type" in message:
            message["type"] = message["type"].lower()

        return message
