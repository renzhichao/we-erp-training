# 快速开始指南

## 5分钟快速上手

### 步骤1: 安装

```bash
# 双击运行
install.bat

# 或手动执行
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

### 步骤2: 配置

编辑 `config.py`：

```python
# 只需修改这两行
TARGET_CONTACT = "你要采集的联系人名称"
```

### 步骤3: 运行

```bash
# 激活虚拟环境
venv\Scripts\activate

# 运行采集器
python crawler.py

# 或使用简化版（跳过确认）
python run_crawler.py
```

### 步骤4: 查看结果

打开 `output/` 目录，查看生成的JSON文件。

## 常用命令

```bash
# 调试窗口问题
python debug_windows.py

# 测试ERP连接
python erp_client.py

# 查看日志
type logs\WeChatCrawler_*.log
```

## 故障排除

| 问题 | 解决方法 |
|------|---------|
| 未找到微信窗口 | 确保微信已启动，运行 `python debug_windows.py` |
| 找不到联系人 | 检查 `config.py` 中的联系人名称是否正确 |
| 消息采集不完整 | 增大 `config.py` 中的 `SCROLL_DELAY` 值 |

## 下一步

- 📖 阅读完整文档: [README.md](README.md)
- 🔧 开发指南: [DEVELOPMENT.md](DEVELOPMENT.md)
