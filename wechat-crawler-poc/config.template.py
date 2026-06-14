# -*- coding: utf-8 -*-
"""
微信聊天记录采集器 - 配置模板
复制此文件为 config.py 并修改参数
"""

# ==================== 目标配置 ====================
# 要采集的联系人名称（必须与微信中显示的名称完全一致）
TARGET_CONTACT = "客户名称"

# ==================== 日期范围 ====================
START_DATE = "2024-01-01"
END_DATE = "2024-12-31"

# ==================== 性能配置 ====================
SCROLL_DELAY = 0.5
MAX_SCROLLS = 500
MESSAGE_BATCH_SIZE = 50

# ==================== 调试配置 ====================
DEBUG_MODE = True
REQUIRE_USER_CONFIRMATION = True

# ==================== ERP API 配置（可选）====================
ENABLE_ERP_UPLOAD = False
ERP_API_URL = "http://localhost:3000/api/v1/crm/chat-import"
ERP_API_TOKEN = ""
