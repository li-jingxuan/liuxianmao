"use client";

import { App, ConfigProvider } from "antd";
import zhCN from "antd/locale/zh_CN";
import type { ReactNode } from "react";

/** 进阶栏目统一注入 Ant Design 主题与中文文案，涵盖各深链页面和弹层。 */
export const GuitarAdvancedProviders = ({ children }: { children: ReactNode }) => (
  <ConfigProvider
    locale={zhCN}
    theme={{
      components: {
        Radio: {
          buttonSolidCheckedBg: "#F0F7FF",
          buttonSolidCheckedColor: "#285BE0",
          buttonSolidCheckedHoverBg: "#E7F0FE",
          buttonSolidCheckedActiveBg: "#DFEAFD",
        },
        Form: {
          itemMarginBottom: 16,
          verticalLabelPadding: "0 0 6px",
          labelColor: "#626E82",
          labelFontSize: 13,
        },
      },
      token: {
        colorPrimary: "#285BE0",
        colorText: "#202838",
        colorTextSecondary: "#626E82",
        colorSuccess: "#19734F",
        colorWarning: "#92600C",
        colorError: "#BC3547",
        colorBgLayout: "#F4F6FA",
        colorBgContainer: "#FFFFFF",
        colorBorder: "#8995A8",
        colorBorderSecondary: "#DCE2EC",
        fontFamily: '"PingFang SC", "Microsoft YaHei", Arial, sans-serif',
        fontSize: 13,
        borderRadius: 6,
        controlHeight: 32,
        controlHeightSM: 24,
        controlHeightLG: 40,
      },
    }}
  >
    <App>{children}</App>
  </ConfigProvider>
);
