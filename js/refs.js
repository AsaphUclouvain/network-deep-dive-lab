/* refs.js — the sources behind every simulation, kept apart from logic and drawing.
   T = Tanenbaum & Wetherall, Computer Networks, 5th edition (Pearson, 2011); section numbers
   checked against the book's table of contents. RFC links go to the RFC Editor.
   tests/refs.test.js fails if a registered simulation has no entry here. */
(function () {
  'use strict';
  const T = sec => ['Tanenbaum & Wetherall, Computer Networks, 5th ed., sec. ' + sec];
  const RFC = (n, title, sec) => ['RFC ' + n + (sec ? ', sec. ' + sec : '') + ' — ' + title, 'https://www.rfc-editor.org/rfc/rfc' + n];
  NET.REFS = {
    'f-network': [T('1.2 (network hardware) and 1.3.1 (protocol hierarchies)'), T('2.6.5 (circuit switching vs packet switching)')],
    'f-layers': [T('1.3 (network software: hierarchies, design issues, connection-oriented vs connectionless)'), T('1.4 (OSI and TCP/IP reference models)')],
    'f-packet': [T('5.6.1 (the IPv4 header)'), T('3.2.2 (error-detecting codes, Internet checksum)'), RFC(791, 'Internet Protocol', '3.1'), RFC(1071, 'Computing the Internet Checksum')],
    'f-addresses': [T('5.6.2 (IP addresses)'), T('5.6.4 (ARP)'), T('6.5.2 (TCP service model, ports)'), RFC(826, 'An Ethernet Address Resolution Protocol'), RFC(6335, 'IANA procedures for port numbers (dynamic range 49152–65535)')],
    'f-devices': [T('4.8.2 (learning bridges)'), T('4.8.4 (repeaters, hubs, bridges, switches, routers, gateways)'), ['IEEE 802.1D / 802.1Q — MAC bridges and bridged networks']],
    'f-router': [T('5.1.1 (store-and-forward packet switching) and 5.1.3 (connectionless service)'), T('5.6.2 (longest matching prefix)'), T('5.6.4 (ICMP, ARP)'), RFC(1812, 'Requirements for IP Version 4 Routers', '5.2')],
    'f-homerouter': [T('1.5.1 (home access: DSL, cable, FTTH)'), T('5.6.2 (NAT)'), T('5.6.4 (DHCP)'), RFC(2131, 'Dynamic Host Configuration Protocol'), RFC(3022, 'Traditional IP Network Address Translator')],
    'f-ipaddr': [T('5.6.2 (prefixes, subnets, CIDR, NAT)'), T('5.6.3 (IPv6)'), RFC(1918, 'Address Allocation for Private Internets'), RFC(4632, 'Classless Inter-domain Routing (CIDR)'), RFC(8200, 'Internet Protocol, Version 6 (IPv6)')],
    'f-names': [T('7.1.1 (name space), 7.1.2 (resource records), 7.1.3 (name servers, zones)'), RFC(1034, 'Domain Names — Concepts and Facilities', '4.2–4.3'), RFC(1035, 'Domain Names — Implementation and Specification', '3.2'), RFC(5737, 'IPv4 Address Blocks Reserved for Documentation')],
    'f-scales': [T('1.2 (Fig. 1-6, classification by scale) and 1.2.1–1.2.5'), T('1.5.1 (Fig. 1-29: access networks, POP, backbone, IXP, peering, transit, tier-1)'), T('2.2 (propagation in guided media)')],
    'f-p2p': [T('7.5.4 (peer-to-peer networks, BitTorrent, Chord, Figs. 7-70 and 7-71)'), ['B. Cohen, "Incentives Build Robustness in BitTorrent", 2003'], ['BEP 3 — The BitTorrent Protocol Specification', 'https://www.bittorrent.org/beps/bep_0003.html'], ['I. Stoica et al., "Chord: A Scalable Peer-to-peer Lookup Service for Internet Applications", ACM SIGCOMM 2001']],
    'headers': [T('1.4.2 and 1.4.3 (the layered model used in the book)'), T('5.6 (IP), 6.5 (TCP), 7.1 (DNS), 7.3.4 (HTTP), 8.9.3 (SSL/TLS)'), RFC(8446, 'The Transport Layer Security (TLS) Protocol Version 1.3'), RFC(9110, 'HTTP Semantics')],
    'journey': [T('1.5.1 (the Internet: access, POP, backbone, IXP)'), T('5.6.1–5.6.4 (IPv4, addresses, ICMP/ARP/DHCP)'), T('6.5.5 (TCP connection establishment)'), T('7.1 (DNS)'), RFC(8446, 'TLS 1.3')],
    'encap': [T('1.3.1 (Fig. 1-15: encapsulation through the layers)'), RFC(791, 'Internet Protocol', '3.1'), RFC(9293, 'Transmission Control Protocol', '3.1'), RFC(1071, 'Computing the Internet Checksum'), ['IEEE 802.3 — Ethernet frame format and CRC-32 FCS']],
    'models': [T('1.4.1 (OSI), 1.4.2 (TCP/IP), 1.4.4–1.4.6 (comparison and critiques)'), ['ISO/IEC 7498-1 — OSI Basic Reference Model'], RFC(1122, 'Requirements for Internet Hosts — Communication Layers', '1.1.3')],
    'linecode': [T('2.5.1 (baseband transmission: NRZ, NRZI, Manchester, 4B/5B)'), ['IEEE 802.3 clause 14 (10BASE-T Manchester) and clause 24 (100BASE-X 4B/5B)']],
    'fourier': [T('2.1.1 (Fourier analysis), 2.1.2 (bandwidth-limited signals), 2.1.3 (maximum data rate: Nyquist, Shannon)'), ['H. Nyquist, "Certain Topics in Telegraph Transmission Theory", 1928'], ['C. E. Shannon, "A Mathematical Theory of Communication", Bell System Technical Journal, 1948']],
    'modulation': [T('2.5.2 (passband transmission: ASK, FSK, PSK, QAM, constellations, Gray code)')],
    'wifi-radio': [T('4.4.2 (the 802.11 physical layer)'), T('2.3 (wireless transmission, attenuation)'), ['IEEE 802.11ax-2021 — HE MCS table (rates for one spatial stream)']],
    'framing': [T('3.1.2 (framing: byte count, byte stuffing, bit stuffing, coding violations)'), RFC(1662, 'PPP in HDLC-like Framing', '4.2'), ['ISO/IEC 13239 — HDLC procedures (bit stuffing)']],
    'crc': [T('3.2.2 (error-detecting codes: parity, checksums, CRC)'), RFC(1071, 'Computing the Internet Checksum'), ['IEEE 802.3 — CRC-32 frame check sequence']],
    'hamming': [T('3.2.1 (error-correcting codes; Fig. 3-6, an (11,7) Hamming code)'), ['R. W. Hamming, "Error Detecting and Error Correcting Codes", Bell System Technical Journal, 1950']],
    'arq': [T('3.3 (stop-and-wait) and 3.4 (sliding window: one-bit, Go-Back-N, Selective Repeat)'), RFC(2018, 'TCP Selective Acknowledgment Options')],
    'aloha': [T('4.2.1 (pure and slotted ALOHA; Fig. 4-3, throughput vs offered load)'), ['N. Abramson, "The ALOHA System — Another Alternative for Computer Communications", AFIPS 1970']],
    'csma': [T('4.2.2 (CSMA/CD), 4.2.5 (wireless LAN protocols, hidden terminals, MACA)'), T('4.4.3 (802.11 MAC: CSMA/CA, NAV, RTS/CTS)'), ['IEEE 802.3 (CSMA/CD) and IEEE 802.11 (DCF)']],
    'switch': [T('4.8.2 (learning bridges)'), T('5.6.4 (ARP)'), RFC(826, 'An Ethernet Address Resolution Protocol'), ['IEEE 802.1D — MAC bridges (address ageing, default 300 s)']],
    'subnet': [T('5.6.2 (IP addresses: prefixes, subnets, CIDR, classful addressing)'), RFC(4632, 'Classless Inter-domain Routing (CIDR)'), RFC(950, 'Internet Standard Subnetting Procedure')],
    'lpm': [T('5.6.2 (CIDR and the longest matching prefix rule)'), RFC(1812, 'Requirements for IP Version 4 Routers', '5.2.4.3')],
    'dijkstra': [T('5.2.2 (shortest path algorithm) and 5.2.5 (link state routing)'), T('5.6.6 (OSPF)'), ['E. W. Dijkstra, "A Note on Two Problems in Connexion with Graphs", Numerische Mathematik, 1959'], RFC(2328, 'OSPF Version 2')],
    'distvec': [T('5.2.4 (distance vector routing, count-to-infinity)'), RFC(2453, 'RIP Version 2', '3.4 (split horizon, poison reverse)')],
    'frag': [T('5.5.5 (packet fragmentation, path MTU discovery)'), T('5.6.1 (IPv4 header fields)'), RFC(791, 'Internet Protocol'), RFC(1191, 'Path MTU Discovery'), RFC(8200, 'IPv6', '5')],
    'nat': [T('5.6.2 (NAT — Network Address Translation)'), RFC(3022, 'Traditional IP Network Address Translator'), RFC(1918, 'Address Allocation for Private Internets'), RFC(8489, 'Session Traversal Utilities for NAT (STUN)')],
    'traceroute': [T('5.6.4 (ICMP, TIME EXCEEDED, use by traceroute)'), RFC(792, 'Internet Control Message Protocol')],
    'ports': [T('6.1.3 (Berkeley sockets) and 6.2.1 (addressing, TSAPs)'), T('6.5.2 (TCP service model, ports)'), RFC(6335, 'IANA procedures for port numbers'), ['POSIX.1-2017 — socket(), bind(), listen(), accept()']],
    'tcp-conn': [T('6.5.5 (connection establishment), 6.5.6 (release), 6.5.7 (state machine)'), RFC(9293, 'Transmission Control Protocol', '3.3.2 and 3.5')],
    'flow': [T('6.2.4 (error and flow control) and 6.5.8 (TCP sliding window, zero window, persist)'), RFC(9293, 'Transmission Control Protocol', '3.8.6'), RFC(7323, 'TCP Extensions for High Performance (window scale)')],
    'cwnd': [T('6.3 (congestion control) and 6.5.10 (TCP congestion control: slow start, AIMD, fast retransmit/recovery)'), RFC(5681, 'TCP Congestion Control'), RFC(6582, 'The NewReno Modification to TCP\'s Fast Recovery'), RFC(9438, 'CUBIC for Fast and Long-Distance Networks')],
    'tcpudp': [T('6.4.1 (UDP) and 6.5 (TCP)'), RFC(768, 'User Datagram Protocol'), RFC(9293, 'Transmission Control Protocol'), RFC(9000, 'QUIC: A UDP-Based Multiplexed and Secure Transport')],
    'session': [T('1.4.1 (the OSI session layer)'), RFC(6265, 'HTTP State Management Mechanism (cookies)'), RFC(9112, 'HTTP/1.1', '9.3 (persistent connections)'), RFC(8446, 'TLS 1.3', '2.2 (resumption)')],
    'checkpoint': [T('1.4.1 (session layer: synchronization and checkpoints)'), RFC(9110, 'HTTP Semantics', '14 (range requests, 206 Partial Content)')],
    'encoding': [T('1.4.1 (the OSI presentation layer)'), RFC(3629, 'UTF-8'), RFC(4648, 'Base16, Base32, and Base64 Data Encodings'), RFC(8259, 'The JSON Data Interchange Format'), ['ITU-T X.690 — ASN.1 encoding rules (BER/DER)']],
    'huffman': [T('7.4.2 (digital video: JPEG steps include Huffman encoding)'), ['D. A. Huffman, "A Method for the Construction of Minimum-Redundancy Codes", Proc. IRE, 1952'], RFC(1951, 'DEFLATE Compressed Data Format', '3.2')],
    'crypto': [T('8.2 (symmetric-key algorithms), 8.3.1 (RSA), 8.7.2 (Diffie-Hellman key exchange)'), ['R. Rivest, A. Shamir, L. Adleman, "A Method for Obtaining Digital Signatures and Public-Key Cryptosystems", CACM, 1978'], ['W. Diffie, M. Hellman, "New Directions in Cryptography", IEEE Trans. Information Theory, 1976']],
    'tls': [T('8.9.3 (SSL/TLS)'), T('8.5 (certificates and PKI)'), RFC(8446, 'The Transport Layer Security (TLS) Protocol Version 1.3', '2 and 4')],
    'dns': [T('7.1 (DNS: name space, resource records, name servers, Fig. 7-6 resolution)'), RFC(1034, 'Domain Names — Concepts and Facilities'), RFC(1035, 'Domain Names — Implementation and Specification'), RFC(8484, 'DNS Queries over HTTPS (DoH)')],
    'http': [T('7.3.4 (HTTP: methods, status codes, headers, caching)'), RFC(9110, 'HTTP Semantics', '9 (methods), 15 (status codes)'), RFC(9111, 'HTTP Caching'), RFC(9112, 'HTTP/1.1')],
    'email': [T('7.2 (electronic mail: architecture, message formats, SMTP, IMAP/POP3)'), RFC(5321, 'Simple Mail Transfer Protocol'), RFC(5322, 'Internet Message Format'), RFC(9051, 'IMAP Version 4rev2'), RFC(7208, 'Sender Policy Framework (SPF)'), RFC(6376, 'DKIM Signatures')]
  };
  // Renders the sources of a simulation as a block that the app appends below the theory.
  NET.sourcesBlock = function (id) {
    const refs = NET.REFS[id];
    if (!refs || !refs.length) return null;
    const items = refs.map(r => r[1] ? NET.h('li', null, NET.h('a', { href: r[1], target: '_blank', rel: 'noopener' }, r[0])) : NET.h('li', null, r[0]));
    return NET.h('details', { class: 'sources', open: '' }, NET.h('summary', null, 'Sources'), NET.h('ul', null, ...items));
  };
})();
