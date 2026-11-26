/* models.js — OSI vs TCP/IP reference models, with protocols, PDUs and devices per layer */
(function () {
  'use strict';
  const { h, s, clear } = NET;
  const INFO = {
    7: { job: 'Provides network services to programs: naming, web, mail, file transfer.', protos: ['HTTP', 'DNS', 'SMTP', 'IMAP', 'SSH', 'DHCP'], dev: 'End hosts only (and proxies, load balancers)', sims: ['dns', 'http', 'email'] },
    6: { job: 'Agrees on how data is represented: character encoding, serialization, compression, encryption.', protos: ['TLS (encryption)', 'UTF-8', 'JSON / Protobuf', 'gzip / Brotli', 'JPEG / H.264'], dev: 'End hosts only', sims: ['encoding', 'huffman', 'crypto', 'tls'] },
    5: { job: 'Manages dialogues: opening, keeping and closing sessions, checkpoints for recovery.', protos: ['TLS sessions & resumption', 'HTTP cookies', 'RPC', 'NetBIOS', 'SIP (calls)'], dev: 'End hosts only', sims: ['session', 'checkpoint'] },
    4: { job: 'Delivers data between processes (ports). TCP adds reliability, ordering, flow and congestion control.', protos: ['TCP', 'UDP', 'QUIC', 'SCTP'], dev: 'End hosts (NAT boxes and firewalls peek at it)', sims: ['ports', 'tcp-conn', 'flow', 'cwnd', 'tcpudp'] },
    3: { job: 'Moves packets across many networks: global addressing and routing.', protos: ['IPv4', 'IPv6', 'ICMP', 'OSPF', 'BGP', 'ARP (between 2 and 3)'], dev: 'Routers, layer-3 switches', sims: ['subnet', 'lpm', 'dijkstra', 'distvec', 'frag', 'nat', 'traceroute'] },
    2: { job: 'Moves frames over one link: framing, MAC addresses, error detection, sharing the medium.', protos: ['Ethernet (802.3)', 'Wi-Fi MAC (802.11)', 'PPP', 'VLAN (802.1Q)'], dev: 'Switches, bridges, Wi-Fi access points', sims: ['framing', 'crc', 'hamming', 'arq', 'aloha', 'csma', 'switch'] },
    1: { job: 'Sends raw bits as signals: voltages, light, radio waves; connectors, timing, modulation.', protos: ['1000BASE-T', 'Fibre optics', '802.11 radio (OFDM)', 'DSL', '4G/5G radio'], dev: 'Cables, hubs, repeaters, modems, transceivers', sims: ['linecode', 'fourier', 'modulation', 'wifi-radio'] }
  };
  NET.register({
    id: 'models', cat: 'overview', icon: '🏛️', title: 'OSI vs TCP/IP: the two reference models',
    desc: 'The seven OSI layers next to the four layers of the Internet’s TCP/IP model. Click a layer for its job, its protocols, its data unit, the devices that work there, and the simulations about it.',
    tags: 'osi model tcp/ip model reference model layers protocols pdu devices hourglass',
    theory: '<p>The <b>OSI model</b> (ISO, 1980s) defines 7 layers, each offering a service to the layer above through an interface, and talking to its <b>peer</b> layer on the other machine through a protocol. It is the standard vocabulary for networking (“a layer-2 switch”).</p><p>The <b>TCP/IP model</b> describes the Internet as it was actually built: link, internet, transport, application. The OSI session and presentation layers are folded into applications and libraries, and the physical and data link layers are often treated together.</p><p>The Internet is shaped like an <b>hourglass</b>: many applications on top, many link technologies at the bottom, and a single narrow waist, IP, that everything runs over.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let sel = 4;
      L.controls.append(h('div', { class: 'group' }, h('span', { class: 'muted' }, 'Click a layer in either model.')));
      const wrap = h('div', { class: 'dwrap' }), info = h('div');
      L.stage.append(wrap, info);
      const TCPIP = [['Application', [5, 6, 7], '#c77dff'], ['Transport', [4], '#ffc145'], ['Internet', [3], '#38c793'], ['Link', [1, 2], '#4f8cff']];
      function draw() {
        const D = NET.Diagram(760, 420, { minWidth: 600 });
        const RH = 50, Y0 = 40;
        D.text(150, 26, 'OSI model (7 layers)', { 'text-anchor': 'middle', 'font-size': 13, fill: '#cfd8ee', 'font-weight': 600 });
        D.text(610, 26, 'TCP/IP model (4 layers)', { 'text-anchor': 'middle', 'font-size': 13, fill: '#cfd8ee', 'font-weight': 600 });
        for (let n = 7; n >= 1; n--) { const Lr = NET.L(n); const y = Y0 + (7 - n) * (RH + 4); D.node({ id: 'o' + n, x: 30, y, w: 240, h: RH, label: n + '  ' + Lr.name, sub: Lr.pdu, fill: n === sel ? Lr.color + '55' : Lr.color + '1a', stroke: Lr.color, sw: n === sel ? 3 : 1.5, onclick: () => { sel = n; draw(); }, help: 'Show details about the ' + Lr.name + ' layer' }); }
        TCPIP.forEach(([name, ls, col], i) => { const top = Math.max(...ls), bot = Math.min(...ls); const y = Y0 + (7 - top) * (RH + 4); const hh = (top - bot + 1) * (RH + 4) - 4; D.node({ id: 't' + i, x: 490, y, w: 240, h: hh, label: name, sub: ls.map(x => 'OSI ' + x).join(' + '), fill: ls.includes(sel) ? col + '55' : col + '1a', stroke: col, sw: ls.includes(sel) ? 3 : 1.5, onclick: () => { sel = ls[ls.length - 1]; draw(); }, help: 'Corresponds to OSI layer(s) ' + ls.join(', ') });
          const cy = y + hh / 2; const yOf = l2 => Y0 + (7 - l2) * (RH + 4) + RH / 2;
          if (ls.length === 1) D.wire({ id: 'm' + i, a: 'o' + ls[0], b: 't' + i, pts: [[270, cy], [490, cy]], color: col + 'aa', dash: '4 4' });
          else {
            const ys = ls.map(yOf); const yt = Math.min(...ys), yb = Math.max(...ys);
            ls.forEach(l2 => { D.wire({ a: 'o' + l2, b: 't' + i, pts: [[270, yOf(l2)], [380, yOf(l2)]], color: col + 'aa', dash: '4 4' }); D.dot(380, yOf(l2), col); });
            D.wire({ a: 't' + i, b: 'o' + ls[0], pts: [[380, yt], [380, yb]], color: col + 'aa', dash: '4 4' });
            D.wire({ id: 'm' + i, a: 'o' + ls[0], b: 't' + i, pts: [[380, cy], [490, cy]], color: col + 'aa', dash: '4 4' }); D.dot(380, cy, col);
          }
        });
        clear(wrap).appendChild(D.svg);
        const I = INFO[sel], Lr = NET.L(sel);
        clear(info).append(h('div', { class: 'fieldbox', style: { borderColor: Lr.color } }, h('b', { style: { color: Lr.color, fontSize: '15px' } }, `Layer ${sel}: ${Lr.name}`),
          h('div', { class: 'kv', style: { marginTop: '8px' } }, h('span', null, 'Job'), h('span', null, I.job), h('span', null, 'Data unit'), h('span', null, Lr.pdu), h('span', null, 'Protocols'), h('span', null, I.protos.join(' · ')), h('span', null, 'Devices'), h('span', null, I.dev), h('span', null, 'TCP/IP layer'), h('span', null, Lr.tcpip)),
          h('h5', { class: 'sub' }, 'Simulations for this layer'), h('div', { class: 'simlinks' }, I.sims.map(id => { const sm = NET.sims.find(x => x.id === id); return sm ? h('a', { class: 'btn', href: '#/' + id, 'data-help': sm.desc }, sm.icon + ' ' + sm.title) : ''; }))));
        NET.msg(L.explain, Lr.name + ' layer', `${I.job} Each layer only uses the services of the layer below and only “talks” to the same layer on the other machine, through the header it adds. That independence is what lets Wi-Fi replace Ethernet without changing TCP, or HTTP/3 replace HTTP/2 without changing IP.`);
      }
      draw();
    }
  });
})();
