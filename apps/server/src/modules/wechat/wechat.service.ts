import { Injectable, Inject, HttpException, HttpStatus } from '@nestjs/common';
import Redis from 'ioredis';
import * as https from 'https';
import { REDIS_CLIENT } from '../../common/redis/redis.module';
import { WechatConfigService } from '../../config/wechat.config';

interface WxSessionResult {
  openid: string;
  session_key: string;
  unionid?: string;
}

interface WxPhoneResult {
  phoneNumber: string;
  purePhoneNumber: string;
  countryCode: string;
}

@Injectable()
export class WechatService {
  constructor(
    private readonly wechatConfig: WechatConfigService,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {}

  async getAccessToken(): Promise<string> {
    const cached = await this.redis.get('wechat:access_token');
    if (cached) return cached;

    const appId = this.wechatConfig.get('wechat_app_id');
    const appSecret = this.wechatConfig.get('wechat_app_secret');

    const data = await this.httpsGet<{
      access_token: string;
      expires_in: number;
    }>(
      `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${appId}&secret=${appSecret}`,
    );

    await this.redis.set(
      'wechat:access_token',
      data.access_token,
      'EX',
      data.expires_in - 60,
    );

    return data.access_token;
  }

  async codeToSession(code: string): Promise<WxSessionResult> {
    const appId = this.wechatConfig.get('wechat_app_id');
    const appSecret = this.wechatConfig.get('wechat_app_secret');

    const data = await this.httpsGet<{
      openid?: string;
      session_key?: string;
      unionid?: string;
      errcode?: number;
      errmsg?: string;
    }>(
      `https://api.weixin.qq.com/sns/jscode2session?appid=${appId}&secret=${appSecret}&js_code=${code}&grant_type=authorization_code`,
    );

    if (data.errcode) {
      throw new HttpException(
        { message: `微信登录失败: ${data.errmsg}`, code: data.errcode },
        HttpStatus.BAD_REQUEST,
      );
    }

    return {
      openid: data.openid!,
      session_key: data.session_key!,
      unionid: data.unionid,
    };
  }

  async getPhoneNumber(phoneCode: string): Promise<WxPhoneResult> {
    const accessToken = await this.getAccessToken();

    const data = await this.httpsPost<{
      errcode: number;
      errmsg: string;
      phone_info?: {
        phoneNumber: string;
        purePhoneNumber: string;
        countryCode: string;
      };
    }>(
      `https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${accessToken}`,
      { code: phoneCode },
    );

    if (data.errcode !== 0) {
      throw new HttpException(
        { message: `获取手机号失败: ${data.errmsg}`, code: data.errcode },
        HttpStatus.BAD_REQUEST,
      );
    }

    return {
      phoneNumber: data.phone_info!.phoneNumber,
      purePhoneNumber: data.phone_info!.purePhoneNumber,
      countryCode: data.phone_info!.countryCode,
    };
  }

  private httpsGet<T>(url: string): Promise<T> {
    return new Promise((resolve, reject) => {
      https
        .get(url, (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            try {
              resolve(JSON.parse(data) as T);
            } catch {
              reject(new Error(`Failed to parse WeChat response: ${data}`));
            }
          });
        })
        .on('error', reject);
    });
  }

  private httpsPost<T>(
    url: string,
    body: Record<string, any>,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const json = JSON.stringify(body);
      const u = new URL(url);
      const req = https.request(
        {
          hostname: u.hostname,
          path: u.pathname + u.search,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(json),
          },
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            try {
              resolve(JSON.parse(data) as T);
            } catch {
              reject(
                new Error(`Failed to parse WeChat response: ${data}`),
              );
            }
          });
        },
      );
      req.on('error', reject);
      req.write(json);
      req.end();
    });
  }
}
