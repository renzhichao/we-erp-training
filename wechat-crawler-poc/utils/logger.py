#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
日志工具模块
"""

import logging
import sys
from pathlib import Path
from datetime import datetime
from colorama import Fore, Style, init

# 初始化 colorama
init(autoreset=True)


class Logger:
    """日志记录器"""

    # 日志级别颜色映射
    LEVEL_COLORS = {
        "DEBUG": Fore.CYAN,
        "INFO": Fore.GREEN,
        "WARNING": Fore.YELLOW,
        "ERROR": Fore.RED,
        "CRITICAL": Fore.RED + Style.BRIGHT,
    }

    def __init__(self, name: str = "WeChatCrawler", log_dir: str = "logs"):
        """
        初始化日志记录器
        :param name: 日志记录器名称
        :param log_dir: 日志文件目录
        """
        self.name = name
        self.log_dir = Path(log_dir)
        self.log_dir.mkdir(parents=True, exist_ok=True)

        # 创建日志记录器
        self.logger = logging.getLogger(name)
        self.logger.setLevel(logging.DEBUG)

        # 清除现有处理器
        self.logger.handlers.clear()

        # 创建文件处理器
        log_file = self.log_dir / f"{name}_{datetime.now().strftime('%Y%m%d')}.log"
        file_handler = logging.FileHandler(log_file, encoding="utf-8")
        file_handler.setLevel(logging.DEBUG)

        # 创建控制台处理器
        console_handler = logging.StreamHandler(sys.stdout)
        console_handler.setLevel(logging.DEBUG if hasattr(config, "DEBUG_MODE") and config.DEBUG_MODE else logging.INFO)

        # 创建格式化器
        file_formatter = logging.Formatter(
            '[%(asctime)s] %(levelname)-8s %(name)s - %(message)s',
            datefmt='%Y-%m-%d %H:%M:%S'
        )
        console_formatter = ColoredFormatter()

        # 设置格式化器
        file_handler.setFormatter(file_formatter)
        console_handler.setFormatter(console_formatter)

        # 添加处理器
        self.logger.addHandler(file_handler)
        self.logger.addHandler(console_handler)

    def debug(self, message: str):
        """记录调试日志"""
        self.logger.debug(message)

    def info(self, message: str):
        """记录信息日志"""
        self.logger.info(message)

    def warning(self, message: str):
        """记录警告日志"""
        self.logger.warning(message)

    def error(self, message: str):
        """记录错误日志"""
        self.logger.error(message)

    def critical(self, message: str):
        """记录严重错误日志"""
        self.logger.critical(message)


class ColoredFormatter(logging.Formatter):
    """彩色日志格式化器"""

    def __init__(self):
        super().__init__('[%(asctime)s] %(levelname)-8s %(message)s', datefmt='%H:%M:%S')

    def format(self, record):
        # 获取日志级别颜色
        level_color = Logger.LEVEL_COLORS.get(
            record.levelname,
            Fore.WHITE
        )

        # 格式化消息
        message = super().format(record)

        # 添加颜色
        return f"{level_color}{message}{Style.RESET_ALL}"


# 兼容导入
try:
    import config
except ImportError:
    # 配置文件不存在时的默认值
    class Config:
        DEBUG_MODE = False
    config = Config()
