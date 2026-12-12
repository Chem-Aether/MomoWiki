# 计算机体系基础

该部分将对整个计算机系统进行深入浅出、系统性的讲解，以便读者对计算机操作逻辑和工作原理有更深入的认识，更好地调试、利用计算机。

## 计算机网络分层架构

下面按常用的五层教学模型，自顶向下展示网络协议栈。每个大框代表一层，层内小框代表该层的典型协议或技术。每层通过约定的接口使用下一层提供的服务，并向上一层提供更高层的通信能力。数据发送时通常从上到下逐层封装，接收时则从下到上逐层解封装

```mermaid
flowchart TB
    subgraph APP["应用层  应用数据"]
        direction LR
        HTTP["HTTP"]
        HTTPS["HTTPS"]
        DNS["DNS"]
        DHCP["DHCP"]
        SMTP["SMTP"]
        SSH["SSH"]
        FTP["FTP"]
        WS["WebSocket"]
    end

    subgraph TRANS["传输层  TCP报文段或UDP数据报"]
        direction LR
        TCP["TCP"]
        UDP["UDP"]
        QUIC["QUIC"]
        SCTP["SCTP"]
        TPad1["XXXXXX"]
        TPad2["XXXXXX"]
        TPad3["XXXXXX"]
        TPad4["XXXXXX"]
    end

    subgraph NET["网络层  IP分组"]
        direction LR
        IPv4["IPv4"]
        IPv6["IPv6"]
        ICMP["ICMP"]
        IPsec["IPsec"]
        OSPF["OSPF"]
        BGP["BGP"]
        NPad1["XXXXX"]
        NPad2["XXXXX"]
    end

    subgraph LINK["数据链路层  帧"]
        direction LR
        ETH["Ethernet"]
        WIFI["Wi-Fi 802.11"]
        PPP["PPP"]
        VLAN["VLAN 802.1Q"]
        ARP["ARP"]
        LPad1["X"]
        LPad2["X"]
        LPad3["X"]
    end

    subgraph PHY["物理层  比特与信号"]
        direction LR
        BASET["双绞线 1000BASE-T"]
        FIBER["光纤 1000BASE-SX"]
        RADIO["无线电波"]
        USBPHY["USB物理接口"]
        PPad1["XXXXXXXXXX"]
    end

    HTTP -->|向下交付| TCP
    TCP -->|封装为IP分组| IPv4
    IPv4 -->|封装为以太网帧| ETH
    ETH -->|编码为比特信号| BASET

    classDef protocol fill:#ffffff,stroke:#2596be,color:#17324d,stroke-width:1.5px
    classDef appLayer fill:#e6f7fa,stroke:#12a8c3,color:#18364a,stroke-width:2px
    classDef transportLayer fill:#eaf5ff,stroke:#448fd1,color:#18364a,stroke-width:2px
    classDef networkLayer fill:#eef8ec,stroke:#64a65b,color:#18364a,stroke-width:2px
    classDef linkLayer fill:#fff4e5,stroke:#e69a35,color:#49350e,stroke-width:2px
    classDef physicalLayer fill:#f5edff,stroke:#9670c2,color:#302044,stroke-width:2px
    class HTTP,HTTPS,DNS,DHCP,SMTP,SSH,FTP,WS,TCP,UDP,QUIC,SCTP,IPv4,IPv6,ICMP,IPsec,OSPF,BGP,ETH,WIFI,PPP,VLAN,ARP,BASET,FIBER,RADIO,USBPHY protocol
    style TPad1 opacity:0
    style TPad2 opacity:0
    style TPad3 opacity:0
    style TPad4 opacity:0
    style NPad1 opacity:0
    style NPad2 opacity:0
    style LPad1 opacity:0
    style LPad2 opacity:0
    style LPad3 opacity:0
    style PPad1 opacity:0
    style APP fill:#e6f7fa,stroke:#12a8c3,stroke-width:2px
    style TRANS fill:#eaf5ff,stroke:#448fd1,stroke-width:2px
    style NET fill:#eef8ec,stroke:#64a65b,stroke-width:2px
    style LINK fill:#fff4e5,stroke:#e69a35,stroke-width:2px
    style PHY fill:#f5edff,stroke:#9670c2,stroke-width:2px
```

应用层协议定义应用之间如何交换数据；传输层负责端到端传输、复用和可靠性；网络层负责寻址与跨网络转发；数据链路层负责相邻节点间成帧与差错检测；物理层负责把比特转换为电、光或无线信号

该五层模型将 OSI 七层模型中的应用层、表示层和会话层合并为应用层，便于理解互联网协议栈。图中的箭头表示发送端的封装方向；接收端处理方向相反
