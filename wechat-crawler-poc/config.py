# -*- coding: utf-8 -*-
"""
微信聊天记录采集器 - 配置文件
"""

# ==================== 目标配置 ====================
# 要采集的联系人名称（必须与微信中显示的名称完全一致）
TARGET_CONTACT = "客户张三"

# ==================== 日期范围 ====================
# 采集的日期范围（格式: YYYY-MM-DD）
START_DATE = "2024-01-01"
END_DATE = "2024-12-31"

# ==================== 性能配置 ====================
# 滚动延迟（秒），越大越稳定但越慢
# 建议: 0.3-0.5秒，如果网络慢可以增加到1秒
SCROLL_DELAY = 0.5

# 最大滚动次数，防止无限循环
# 建议: 500-1000次，足够覆盖大部分聊天记录
MAX_SCROLLS = 500

# 每N条消息保存一次，防止数据丢失
MESSAGE_BATCH_SIZE = 50

# 超时配置
WINDOW_TIMEOUT = 10  # 查找窗口超时时间（秒）
CONTROL_TIMEOUT = 5  # 查找控件超时时间（秒）

# ==================== ERP API 配置（可选）====================
# 是否自动上传到ERP系统
ENABLE_ERP_UPLOAD = False

# ERP API地址
ERP_API_URL = "http://localhost:3000/api/v1/crm/chat-import"

# ERP API Token（需要在ERP系统中生成）
ERP_API_TOKEN = ""

# 批量上传大小
UPLOAD_BATCH_SIZE = 100

# ==================== 调试配置 ====================
# 调试模式（打印详细日志）
DEBUG_MODE = True

# 无头模式（不显示操作过程，注意：微信需要可见窗口）
HEADLESS_MODE = False

# 保存截图（用于调试）
SAVE_SCREENSHOTS = False

# ==================== 高级配置 ====================
# UI控件查找策略（优先级从高到低）
CONTROL_FIND_STRATEGIES = [
    "name",        # 控件名称
    "automation_id", # 自动化ID
    "class_name",  # 类名
    "image",       # 图像识别（需要额外配置）
]

# 消息类型映射
MESSAGE_TYPE_MAPPING = {
    "[图片]": "image",
    "[语音]": "voice",
    "[视频]": "video",
    "[链接]": "link",
    "[文件]": "file",
    "[位置]": "location",
    "[表情]": "emoji",
}

# 时间解析模式
TIME_PARSE_MODE = "auto"  # auto | strict | loose

# ==================== 风险控制 ====================
# 自动停止条件（防止误操作）
AUTO_STOP_ON_ERROR = True
MAX_CONSECUTIVE_ERRORS = 10

# 是否保存中间结果
SAVE_INTERMEDIATE_RESULTS = True

# ==================== 合规配置 ====================
# 采集前的用户确认
REQUIRE_USER_CONFIRMATION = True

# 脱敏处理（隐藏敏感信息）
MASK_SENSITIVE_INFO = False

# 允许的消息类型（过滤掉不需要的类型）
ALLOWED_MESSAGE_TYPES = ["text", "image", "link"]  # 空列表表示不过滤
