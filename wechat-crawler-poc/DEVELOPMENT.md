# 微信聊天记录采集器 - 开发文档

本文档面向开发者，提供详细的开发说明和调试指南。

## 🏗️ 架构设计

### 项目结构

```
wechat-crawler-poc/
├── config.py           # 配置文件（所有参数集中管理）
├── crawler.py          # 核心采集逻辑
├── run_crawler.py      # 简化版运行脚本
├── erp_client.py       # ERP API客户端（可选）
├── debug_windows.py    # 窗口调试工具
├── utils/              # 工具模块
│   ├── __init__.py
│   ├── logger.py       # 日志工具
│   └── parser.py       # 消息解析器
├── output/             # 输出目录
├── logs/               # 日志目录
└── reference_images/   # 参考图像（用于图像识别回退）
```

### 核心类

#### 1. WeChatCrawler（核心采集器）

```python
class WeChatCrawler:
    """主要采集逻辑"""

    def run() -> bool
        """执行完整采集流程"""

    def _find_wechat_window() -> bool
        """查找微信主窗口"""

    def _open_contact() -> bool
        """打开目标联系人"""

    def _open_chat_history() -> bool
        """打开聊天记录页面"""

    def _collect_messages() -> bool
        """采集聊天记录"""

    def _save_results()
        """保存结果"""
```

#### 2. MessageParser（消息解析器）

```python
class MessageParser:
    """消息解析"""

    def parse_message_item(item) -> Optional[Dict]
        """解析单条消息"""

    def _parse_time(time_str) -> Optional[str]
        """解析时间"""

    def _detect_message_type(item, content) -> str
        """检测消息类型"""
```

#### 3. Logger（日志工具）

```python
class Logger:
    """日志记录"""

    def debug/info/warning/error/critical(message)
        """记录不同级别的日志"""
```

## 🔧 开发环境搭建

### 前置要求

- **操作系统**: Windows 10/11
- **Python**: 3.8+ （推荐 3.10 或 3.11）
- **微信**: PC客户端（已登录）

### 安装步骤

```bash
# 1. 克隆项目（或直接使用）
cd wechat-crawler-poc

# 2. 创建虚拟环境
python -m venv venv

# 3. 激活虚拟环境
venv\Scripts\activate

# 4. 安装依赖
pip install -r requirements.txt

# 5. 配置参数
# 编辑 config.py 文件
```

## 🐛 调试指南

### 1. 窗口调试

使用 `debug_windows.py` 查看所有窗口信息：

```bash
python debug_windows.py
```

**输出示例**：
```
============================================================
所有顶层窗口
============================================================
微信 [WeChatMainWndForPC]
  ...
============================================================
查找微信窗口
============================================================
✅ 找到窗口: Name='微信'

窗口详细信息:
  名称: 微信
  类名: WeChatMainWndForPC
  可见: True
```

### 2. UI控件检查

使用 `uiautomation2` 提供的工具：

```bash
# 安装可视化工具
pip install uiautomation2[show]

# 启动UI查看器
automation-ui-visualizer
```

这将显示一个实时UI树结构，帮助找到正确的控件路径。

### 3. 消息解析调试

修改 `config.py` 中的调试设置：

```python
DEBUG_MODE = True  # 启用调试日志
SAVE_SCREENSHOTS = True  # 保存截图（如已实现）
```

查看日志文件：

```bash
# 查看今天的日志
type logs\WeChatCrawler_20240614.log
```

### 4. 常见问题排查

#### 问题：找不到控件

**排查步骤**：

1. 使用 `debug_windows.py` 检查窗口名称
2. 使用UI查看器检查控件路径
3. 检查控件是否存在超时设置

**示例代码**：

```python
# 在 crawler.py 中添加调试信息
def _find_wechat_window(self):
    # 打印所有窗口
    root = auto.GetRootControl()
    for window in root.GetChildren():
        self.logger.debug(f"窗口: {window.Name} [{window.ClassName}]")
```

#### 问题：消息解析失败

**排查步骤**：

1. 检查UI结构是否变化
2. 使用UI查看器查看消息控件的实际结构
3. 在 `parser.py` 中添加调试输出

**示例代码**：

```python
def _extract_texts(self, item):
    # 添加调试输出
    self.logger.debug(f"控件文本: {item.GetWindowText()}")
    self.logger.debug(f"子控件数量: {len(item.GetChildren())}")
```

## 📝 添加新功能

### 1. 添加新的消息类型

在 `utils/parser.py` 中添加：

```python
def _detect_message_type(self, item, content: str) -> str:
    # 添加新的消息类型检测
    if "[新类型]" in content:
        return "new_type"
    # ...
```

在 `config.py` 中添加映射：

```python
MESSAGE_TYPE_MAPPING = {
    # ...
    "[新类型]": "new_type",
}
```

### 2. 添加新的控件查找策略

在 `crawler.py` 中添加：

```python
def _open_contact(self) -> bool:
    # 添加新的查找方法
    # 方法3: 通过快捷键
    import uiautomation.uiautomation as ua
    ua.SendKeys(ua.Keys.VK_F3)  # 假设F3是搜索快捷键
    # ...
```

### 3. 集成图像识别回退

```python
def _click_menu_item_by_image(self, menu_name: str) -> bool:
    """使用图像识别点击菜单项"""
    try:
        import pyautogui

        # 查找参考图像
        image_path = f"reference_images/{menu_name}.png"
        location = pyautogui.locateOnScreen(image_path, confidence=0.7)

        if location:
            center = pyautogui.center(location)
            pyautogui.click(center)
            return True

        return False

    except Exception as e:
        self.logger.error(f"图像识别失败: {e}")
        return False
```

## 🧪 测试指南

### 单元测试

创建 `tests/test_parser.py`：

```python
import unittest
from utils.parser import MessageParser

class TestMessageParser(unittest.TestCase):
    def setUp(self):
        self.parser = MessageParser()

    def test_parse_time(self):
        result = self.parser._parse_time("2024-06-14 10:00:00")
        self.assertEqual(result, "2024-06-14 10:00:00")

if __name__ == "__main__":
    unittest.main()
```

### 手动测试

创建测试脚本 `tests/manual_test.py`：

```python
from crawler import WeChatCrawler
import config

# 设置测试参数
config.TARGET_CONTACT = "测试联系人"
config.START_DATE = "2024-06-01"
config.END_DATE = "2024-06-14"

# 运行测试
crawler = WeChatCrawler()
crawler.run()
```

## 🔒 安全考虑

### 1. 敏感信息处理

添加脱敏功能：

```python
def mask_sensitive_info(text: str) -> str:
    """隐藏敏感信息"""
    # 手机号
    text = re.sub(r'\d{11}', '[手机号]', text)
    # 身份证号
    text = re.sub(r'\d{18}', '[身份证号]', text)
    return text
```

### 2. 权限控制

确保ERP API使用Token认证：

```python
headers = {
    "Authorization": f"Bearer {api_token}",
    "Content-Type": "application/json"
}
```

## 📊 性能优化

### 1. 并发处理

对于批量联系人采集：

```python
import concurrent.futures

def collect_multiple_contacts(contacts):
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
        futures = [executor.submit(collect_single, contact) for contact in contacts]
        results = [f.result() for f in concurrent.futures.as_completed(futures)]
    return results
```

### 2. 缓存优化

缓存已采集的消息：

```python
def _message_exists(self, message: Dict) -> bool:
    # 使用集合加速查找
    message_key = (message.get("time"), message.get("content"))
    return message_key in self.message_cache
```

## 🚀 部署建议

### 1. 打包为可执行文件

使用 `pyinstaller`：

```bash
pip install pyinstaller

# 打包
pyinstaller --onefile --windowed crawler.py
```

### 2. 自动化部署

创建部署脚本 `deploy.bat`：

```batch
@echo off
echo 正在部署微信聊天记录采集器...

REM 创建虚拟环境
python -m venv venv

REM 安装依赖
call venv\Scripts\activate.bat
pip install -r requirements.txt

REM 配置
copy config.template.py config.py

echo 部署完成！
echo 请编辑 config.py 配置参数
```

## 📚 参考资源

- [uiautomation2 文档](https://github.com/yinkaisheng/Python-UIAutomation-for-Windows)
- [Python Windows 自动化](https://pyautogui.readthedocs.io/)
- [微信 PC 客户端 UI 结构分析](https://github.com/WeChat-BOT/)

## 🤝 贡献指南

1. Fork 本项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

---

**免责声明**: 本项目仅供学习和研究使用，请勿用于非法用途。
