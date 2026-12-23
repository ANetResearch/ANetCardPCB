接口表（R29）
================

本页由 ``tools/eda/pin_names.py`` 从工程文件生成，供固件编写时核对。网名中的 GPIO 号与芯片引脚逐一校验，依据
`ESP32-S3 规格书 <https://documentation.espressif.com/esp32-s3_datasheet_en.pdf#page=22>`_ 的 IO MUX 功能表。

命名规则
--------

- 主控引脚的网络以 ``IO<GPIO 号>_功能`` 命名，GPIO 号必须等于该引脚的实际编号。
- 低有效的复位、片选、检测与启动网络以 ``_N`` 结尾。按键网络不加后缀，按下均为低电平。
- 串联电阻另一侧的网络以 ``_R`` 结尾。
- 原理图符号中，默认功能名与 GPIO 号不同的引脚同时标出两者，例如 36 脚为 ``GPIO48/SPICLK_N``，37 脚为 ``GPIO47/SPICLK_P``。

主控 U1
-------

.. list-table::
   :header-rows: 1
   :widths: 11 7 21 11 30 20

   * - GPIO
     - 引脚
     - 网络
     - 方向
     - 说明
     - 其他端点
   * - GPIO0
     - 5
     - ``IO0_BOOT_N``
     - 输入
     - 启动模式；BOOT 键或自动下载电路拉低进入下载
     - BOOT_KEY.1、Q8.3、R10.2
   * - GPIO1
     - 6
     - ``IO1_BAT_SENSE``
     - 模拟输入
     - 电池电压经 1 MΩ / 2 MΩ 分压，读数为电池电压的 2/3
     - C30.2、R27.1、R30.2
   * - GPIO2
     - 7
     - ``IO2_PWR_HOLD``
     - 输出
     - 高：保持供电
     - Q13.1、R108.2
   * - GPIO3
     - 8
     - ``IO3_JTAG_SEL``
     - 启动配置
     - 10 kΩ 上拉
     - R92.2
   * - GPIO4
     - 9
     - ``IO4_KEY_A``
     - 输入
     - A 键，按下为低
     - Q6.3、R25.2
   * - GPIO5
     - 10
     - ``IO5_KEY_B``
     - 输入
     - B 键，按下为低
     - Q7.3、R26.2
   * - GPIO6
     - 11
     - ``IO6_PA_EN``
     - 输出
     - 高：喇叭功放工作；默认下拉
     - R60.1、U11.1
   * - GPIO7
     - 12
     - ``IO7_RGB_SINGLE``
     - 输出
     - LED1，WS2812 数据
     - LED1.3、R7.1
   * - GPIO8
     - 13
     - ``IO8_I2C_SDA``
     - 双向
     - 2.2 kΩ 上拉
     - R11.2、U10.19、U12.3、U13.28、U15.14、U16.2、U3.2
   * - GPIO9
     - 14
     - ``IO9_I2C_SCL``
     - 输出
     - 2.2 kΩ 上拉，400 kHz
     - R12.2、U10.1、U12.4、U13.27、U15.13、U16.1、U3.1
   * - GPIO10
     - 15
     - ``IO10_LCD_CS_N``
     - 输出
     - 低有效
     - LCD1.8、R91.2
   * - GPIO11
     - 16
     - ``IO11_LCD_MOSI``
     - 输出
     - 屏幕 SDA
     - LCD1.10
   * - GPIO12
     - 17
     - ``IO12_LCD_SCLK``
     - 输出
     - 屏幕 SCL
     - LCD1.9
   * - GPIO13
     - 18
     - ``IO13_I2S_WS``
     - 输出
     - 播放与采集共用
     - C69.2、C96.2、U10.8、U12.10
   * - GPIO14
     - 19
     - ``IO14_I2S_BCLK``
     - 输出
     - 播放与采集共用
     - C67.2、C95.2、U10.6、U12.9
   * - GPIO15
     - 21
     - ``IO15_I2S_DIN``
     - 输入
     - 来自 U12（麦克风）
     - R65.1、R66.1
   * - GPIO16
     - 22
     - ``IO16_I2S_DOUT``
     - 输出
     - 至 U10（播放）
     - U10.9
   * - GPIO17
     - 23
     - ``IO17_LCD_DC``
     - 输出
     - 低：命令；高：数据
     - LCD1.7
   * - GPIO18
     - 24
     - ``IO18_TF_MOSI``
     - 输出
     - TF 卡 CMD
     - D13.1、J1.3、R78.1
   * - GPIO19
     - 25
     - ``IO19_WHEEL_SW``
     - 输入
     - 滚轮按压，按下为低；默认属于片内 USB，须先配置为普通输入
     - R118.1、SW3.S
   * - GPIO21
     - 27
     - ``IO21_TF_SCLK``
     - 输出
     - TF 卡 CLK，经 R9
     - R9.2
   * - GPIO38
     - 43
     - ``IO38_I2S_MCLK``
     - 输出
     - 播放与采集共用
     - C66.2、C94.2、U10.2、U12.5
   * - GPIO39
     - 44
     - ``IO39_TF_MISO``
     - 输入
     - TF 卡 DAT0
     - D11.1、J1.7、R76.1
   * - GPIO41
     - 47
     - ``IO41_RGB_CHAIN``
     - 输出
     - LED7 至 LED3，WS2812 数据
     - LED7.3
   * - GPIO42
     - 48
     - ``IO42_TF_CS_N``
     - 输出
     - 低有效，TF 卡 DAT3
     - D14.1、J1.2、R79.1
   * - GPIO43
     - 49
     - ``IO43_UART0_TX``
     - 输出
     - 至 CH340K，经 R1
     - R1.2
   * - GPIO44
     - 50
     - ``IO44_UART0_RX``
     - 输入
     - 来自 CH340K
     - U9.8
   * - GPIO45
     - 51
     - ``IO45_VDD_SEL``
     - 启动配置
     - 10 kΩ 下拉，VDD_SPI 为 3.3 V
     - R93.1
   * - GPIO46
     - 52
     - ``IO46_BOOT_SEL``
     - 启动配置
     - 10 kΩ 下拉
     - R94.1
   * - GPIO47
     - 37
     - ``IO47_WHEEL_B``
     - 输入
     - 滚轮 B 相，10 kΩ 上拉
     - R116.1、SW3.B
   * - GPIO48
     - 36
     - ``IO48_WHEEL_A``
     - 输入
     - 滚轮 A 相，10 kΩ 上拉
     - R115.1、SW3.A

- 未使用：GPIO20（26 脚）、GPIO40（45 脚）。
- GPIO33 至 GPIO37 由片内八线 PSRAM 占用，GPIO26 至 GPIO32 由 Flash 与 PSRAM 占用，均不可用。

扩展 IO
-------

两片 PCA9557 挂在 I2C 总线上。启动后应先把极性寄存器写为 0x00，否则 IO4 至 IO7 的读数反相。

.. list-table::
   :header-rows: 1
   :widths: 14 7 7 17 9 26 20

   * - 器件与地址
     - 端口
     - 引脚
     - 网络
     - 方向
     - 说明
     - 其他端点
   * - U3，0x19
     - IO0
     - 6
     - ``LCD_BL``
     - 输出
     - 开漏，高：背光点亮；复位后默认点亮
     - R85.1、R87.1
   * - U3，0x19
     - IO1
     - 7
     - ``LCD_RST_N``
     - 输出
     - 低：屏幕复位；默认下拉
     - LCD1.11、R120.1
   * - U3，0x19
     - IO2
     - 9
     - ``MOTOR_CTRL``
     - 输出
     - 高：马达转动；默认下拉
     - R81.1、R82.2
   * - U3，0x19
     - IO3
     - 10
     - ``COB_EN``
     - 输出
     - 高：COB 点亮；默认下拉
     - R104.1、R105.2
   * - U3，0x19
     - IO4
     - 11
     - ``VBUS_N``
     - 输入
     - 低：USB 已接入
     - Q14.3、R110.1
   * - U3，0x19
     - IO5
     - 12
     - ``HP_DET``
     - 输入
     - 高：耳机已插入
     - J2.5、R101.2
   * - U3，0x19
     - IO6
     - 13
     - ``HP_EN``
     - 输出
     - 高：耳机放大器工作；默认下拉
     - R102.1、U17.13
   * - U3，0x19
     - IO7
     - 14
     - ``TF_CD_N``
     - 输入
     - 低：TF 卡已插入；极性以实物确认
     - J1.CD、R109.1
   * - U16，0x1A
     - IO0
     - 6
     - ``KEY_UP``
     - 输入
     - 按下为低
     - R95.1、SW1.1
   * - U16，0x1A
     - IO1
     - 7
     - ``KEY_LEFT``
     - 输入
     - 按下为低
     - R96.1、SW1.3
   * - U16，0x1A
     - IO2
     - 9
     - ``KEY_DOWN``
     - 输入
     - 按下为低
     - R97.1、SW1.5
   * - U16，0x1A
     - IO3
     - 10
     - ``KEY_RIGHT``
     - 输入
     - 按下为低
     - R98.1、SW1.7
   * - U16，0x1A
     - IO4
     - 11
     - ``KEY_START``
     - 输入
     - 按下为低
     - R99.1、SW2.1
   * - U16，0x1A
     - IO5
     - 12
     - ``KEY_SELECT``
     - 输入
     - 按下为低
     - R100.1、SW2.5
   * - U16，0x1A
     - IO6
     - 13
     - ``CHG_ACTIVE``
     - 输入
     - 高：充电中；无 USB 时亦为高
     - Q15.3、R111.1
   * - U16，0x1A
     - IO7
     - 14
     - ``CHG_DONE``
     - 输入
     - 高：已充满；无 USB 时亦为高
     - Q16.3、R112.1
