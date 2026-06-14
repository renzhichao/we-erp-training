#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
ERP API客户端模块（可选）
用于将采集到的聊天记录上传到ERP系统
"""

import requests
from typing import Dict, List, Optional
import json


class ERPClient:
    """ERP系统API客户端"""

    def __init__(self, api_url: str, api_token: str):
        """
        初始化客户端
        :param api_url: ERP API地址
        :param api_token: API Token
        """
        self.api_url = api_url
        self.api_token = api_token
        self.headers = {
            "Authorization": f"Bearer {api_token}",
            "Content-Type": "application/json"
        }

    def upload_chat_history(self, chat_data: Dict) -> bool:
        """
        上传聊天记录
        :param chat_data: 聊天记录数据
        :return: 是否成功
        """
        try:
            response = requests.post(
                self.api_url,
                headers=self.headers,
                json=chat_data,
                timeout=30
            )

            if response.status_code == 200:
                result = response.json()
                print(f"✅ 上传成功: {result.get('message', 'OK')}")
                return True
            else:
                print(f"❌ 上传失败: {response.status_code} - {response.text}")
                return False

        except requests.exceptions.Timeout:
            print("❌ 上传超时")
            return False
        except requests.exceptions.ConnectionError:
            print("❌ 连接失败，请检查ERP服务是否运行")
            return False
        except Exception as e:
            print(f"❌ 上传错误: {e}")
            return False

    def batch_upload(self, messages: List[Dict], batch_size: int = 100) -> bool:
        """
        批量上传消息
        :param messages: 消息列表
        :param batch_size: 每批次大小
        :return: 是否全部成功
        """
        success_count = 0
        total = len(messages)

        for i in range(0, total, batch_size):
            batch = messages[i:i + batch_size]
            print(f"正在上传 {i + 1}-{min(i + batch_size, total)}/{total} 条消息...")

            if self.upload_chat_history({"messages": batch}):
                success_count += len(batch)

        print(f"✅ 上传完成: {success_count}/{total} 条消息成功")
        return success_count == total

    def test_connection(self) -> bool:
        """
        测试API连接
        :return: 连接是否成功
        """
        try:
            # 尝试调用健康检查接口
            health_url = self.api_url.replace("/chat-import", "/health")
            response = requests.get(health_url, timeout=5)

            if response.status_code == 200:
                print("✅ ERP API连接正常")
                return True
            else:
                print(f"⚠️ ERP API响应异常: {response.status_code}")
                return False

        except Exception as e:
            print(f"❌ 无法连接到ERP API: {e}")
            return False


def main():
    """测试函数"""
    import config

    if not config.ERP_API_TOKEN:
        print("⚠️ 未配置ERP_API_TOKEN，跳过上传测试")
        return

    client = ERPClient(
        api_url=config.ERP_API_URL,
        api_token=config.ERP_API_TOKEN
    )

    # 测试连接
    client.test_connection()

    # 示例：上传测试数据
    test_data = {
        "target_contact": "测试联系人",
        "messages": [
            {
                "time": "2024-06-14 10:00:00",
                "sender": "测试用户",
                "content": "这是一条测试消息",
                "type": "text"
            }
        ]
    }

    print("\n上传测试数据...")
    client.upload_chat_history(test_data)


if __name__ == "__main__":
    main()
