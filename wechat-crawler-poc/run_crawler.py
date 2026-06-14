#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
简化版运行脚本 - 适合快速测试
"""

import sys
from pathlib import Path

# 添加项目根目录到Python路径
project_root = Path(__file__).parent
sys.path.insert(0, str(project_root))

# 导入核心采集器
from crawler import WeChatCrawler

# 导入配置
import config


def main():
    """简化版主函数"""
    print("=" * 60)
    print("微信聊天记录采集器 - 快速运行版本")
    print("=" * 60)
    print(f"目标联系人: {config.TARGET_CONTACT}")
    print(f"日期范围: {config.START_DATE} 至 {config.END_DATE}")
    print("")
    print("提示：")
    print("  - 确保微信PC客户端已启动并登录")
    print("  - 采集过程中请不要操作微信")
    print("  - 按 Ctrl+C 可以随时停止")
    print("")

    # 跳过用户确认
    if config.REQUIRE_USER_CONFIRMATION:
        config.REQUIRE_USER_CONFIRMATION = False

    # 运行采集器
    try:
        crawler = WeChatCrawler()
        success = crawler.run()

        if success:
            print("\n✅ 采集成功！查看 output/ 目录获取结果文件")
        else:
            print("\n❌ 采集失败，请查看日志了解详情")

    except KeyboardInterrupt:
        print("\n\n⚠️  用户中断采集")
    except Exception as e:
        print(f"\n❌ 发生错误: {e}")
        import traceback
        traceback.print_exc()


if __name__ == "__main__":
    main()
