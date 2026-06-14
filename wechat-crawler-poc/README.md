# 微信聊天记录采集器 POC

基于 `uiautomation2` 的微信PC端聊天记录自动化采集工具。

## 🎯 项目目标

为ERP系统CRM模块提供微信聊天记录导入功能的POC验证。

## 📋 前置要求

- **操作系统**: Windows 10/11
- **Python**: 3.8+ （推荐 3.10）
- **微信**: PC客户端（已登录）

## 🚀 快速开始

### 1. 安装依赖

#### 方式A: 一键安装（推荐）

双击运行 `install.bat`

#### 方式B: 手动安装

```bash
# 创建虚拟环境
python -m venv venv

# 激活虚拟环境
venv\Scripts\activate

# 安装依赖
pip install -r requirements.txt
```

### 2. 配置参数

编辑 `config.py` 文件：

```python
# 必填项
TARGET_CONTACT = "客户名称"  # 要采集的联系人

# 选填项
START_DATE = "2024-01-01"  # 起始日期
END_DATE = "2024-12-31"    # 结束日期
```

### 3. 运行采集

```bash
# 激活虚拟环境
venv\Scripts\activate

# 运行采集脚本
python crawler.py
```

### 4. 查看结果

采集结果保存在 `output/` 目录：
- `chat_history_YYYYMMDD_HHMMSS.json` - 聊天记录JSON文件
- `chat_history_YYYYMMDD_HHMMSS.log` - 运行日志

## 📁 目录结构

```
wechat-crawler-poc/
├── README.md              # 本文档
├── requirements.txt       # Python依赖
├── install.bat           # 一键安装脚本
├── config.py             # 配置文件
├── crawler.py            # 核心采集脚本
├── erp_client.py         # ERP API客户端（可选）
├── run_crawler.py        # 简化版运行脚本
├── utils/
│   ├── __init__.py
│   ├── parser.py        # 聊天记录解析工具
│   └── logger.py        # 日志工具
├── reference_images/     # 参考图像（如需图像识别回退）
├── output/              # 输出目录
│   └── .gitkeep
└── logs/                # 日志目录
    └── .gitkeep
```

## 🔧 配置说明

### config.py 完整配置

```python
# ========== 目标配置 ==========
TARGET_CONTACT = "张三"  # 要采集的联系人名称

# ========== 日期范围 ==========
START_DATE = "2024-01-01"  # 起始日期
END_DATE = "2024-12-31"    # 结束日期

# ========== 性能配置 ==========
SCROLL_DELAY = 0.5      # 滚动延迟（秒），越大越稳定但越慢
MAX_SCROLLS = 500       # 最大滚动次数，防止无限循环
MESSAGE_BATCH_SIZE = 50 # 每N条消息保存一次

# ========== ERP API 配置（可选） ==========
ENABLE_ERP_UPLOAD = False  # 是否自动上传到ERP
ERP_API_URL = "http://localhost:3000/api/v1/crm/chat-import"
ERP_API_TOKEN = ""         # API Token

# ========== 调试配置 ==========
DEBUG_MODE = True       # 调试模式（打印详细日志）
HEADLESS_MODE = False   # 无头模式（不显示操作过程）
```

## 🐛 调试指南

### 调试模式

设置 `config.py` 中的 `DEBUG_MODE = True`，会打印详细日志：

```
[2024-06-14 10:30:00] INFO  正在查找微信窗口...
[2024-06-14 10:30:01] DEBUG 窗口类名: WeChatMainWndForPC
[2024-06-14 10:30:01] INFO  ✅ 找到微信窗口
[2024-06-14 10:30:02] DEBUG 尝试搜索: 张三
[2024-06-14 10:30:03] INFO  ✅ 已打开联系人: 张三
```

### 常见问题

#### Q1: 提示"未找到微信窗口"

**原因**: 微信未启动或窗口名称不匹配

**解决方法**:
1. 确保微信PC客户端已启动并登录
2. 使用 `debug_windows.py` 脚本查看实际窗口名称

```bash
python debug_windows.py
```

#### Q2: 找不到菜单按钮

**原因**: 微信UI结构可能因版本不同而变化

**解决方法**:
1. 使用 `debug_inspect.py` 脚本检查UI结构
2. 根据实际结构调整代码中的控件路径

```bash
python debug_inspect.py
```

#### Q3: 采集到的消息不完整

**原因**: 滚动速度太快或微信加载延迟

**解决方法**:
- 增大 `config.py` 中的 `SCROLL_DELAY` 值
- 检查网络连接是否正常

#### Q4: OCR识别错误多

**原因**: 图像识别依赖分辨率和DPI设置

**解决方法**:
- 调整Windows显示设置为100% DPI
- 使用控件识别优先模式（已默认）

### UI结构调试

使用 `uiautomation2` 的可视化工具：

```bash
# 安装自动化测试工具
pip install uiautomation2[show]

# 运行UI查看器
automation-ui-visualizer
```

## 📊 输出格式

### JSON格式示例

```json
{
  "target_contact": "张三",
  "date_range": {
    "start": "2024-01-01",
    "end": "2024-12-31"
  },
  "total_messages": 150,
  "messages": [
    {
      "time": "2024-06-14 10:30:00",
      "sender": "张三",
      "content": "你好，请问产品价格是多少？",
      "type": "text"
    },
    {
      "time": "2024-06-14 10:31:00",
      "sender": "我",
      "content": "您好，价格是XXX元",
      "type": "text"
    }
  ],
  "metadata": {
    "collected_at": "2024-06-14 10:35:00",
    "crawl_duration_seconds": 120
  }
}
```

## 🔐 合规说明

**重要提示**:
- 本工具仅供个人使用，用于管理自己的聊天记录
- 使用前请获得聊天对方的同意
- 请勿用于商业目的或违反微信服务条款
- 用户需自行承担使用风险

## 📝 开发说明

### 添加新的消息类型解析

编辑 `utils/parser.py`，添加对应的解析逻辑：

```python
def parse_message_item(item):
    # 添加新的消息类型检测
    if item.ImageControl(Name='[新类型]'):
        return parse_new_type(item)
```

### 集成到ERP系统

1. 确保 `config.py` 中已配置 ERP API
2. 设置 `ENABLE_ERP_UPLOAD = True`
3. 运行时会自动上传到ERP系统

## 🎨 后续优化方向

- [ ] 支持批量联系人采集
- [ ] 添加图像识别回退方案
- [ ] 支持语音消息转文字
- [ ] 添加GUI配置界面
- [ ] 支持增量更新

## 📧 联系方式

如有问题，请联系开发团队。

---

**免责声明**: 本POC仅供参考学习使用，请勿用于非法用途。
