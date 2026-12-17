# Teams Clone

Clone do Microsoft Teams que eu fiz pra estudar WebRTC: você abre a página, cai numa sala com link único (UUID), manda o link pra quem vai participar e pronto — vídeo, áudio e chat em tempo real, sem cadastro.

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-010101?style=for-the-badge&logo=socket.io&logoColor=white)
![WebRTC](https://img.shields.io/badge/WebRTC-333333?style=for-the-badge&logo=webrtc&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-323330?style=for-the-badge&logo=javascript&logoColor=F7DF1E)
![MIT License](https://img.shields.io/badge/License-MIT-green.svg)

## Funcionalidades

- **Sala por link**: a home redireciona pra uma sala com UUID; quem tiver o link entra.
- **Vídeo e áudio** entre os participantes via WebRTC (PeerJS), em malha (cada um conecta com cada um).
- **Chat em tempo real** com nome de exibição e horário, escapado contra XSS.
- **Lista e contador de participantes** da sala.
- **Silenciar / desligar a câmera**, com estado visual nos botões.
- **Compartilhar a tela** (troca a trilha de vídeo enviada pros outros participantes).
- **Copiar link da sala** com um clique e **sair da reunião**.
- Se a câmera ou o microfone forem negados, você entra só ouvindo e participando do chat.
- Interface em português, responsiva, com chat/participantes recolhíveis no celular.

## Como rodar

Pré-requisito: Node.js 18 ou mais novo.

```bash
git clone https://github.com/Benevanio/teams-clone.git
cd teams-clone
npm install
npm run dev
```

Depois abra http://localhost:5000 — você é redirecionado pra uma sala nova. Pra testar com outra pessoa (ou outra aba/janela), copie o link da sala e abra nele.

> Câmera e microfone só funcionam em `localhost` ou HTTPS, por regra do navegador. Pra colocar no ar, use um host com HTTPS e a variável `PORT` que ele fornecer (`npm start`).

## Como funciona

- **Socket.IO** cuida da sinalização e do chat: quem entra/sai de cada sala, lista de participantes e mensagens. Os eventos são escopados por sala — nada vaza de uma reunião pra outra.
- **PeerJS** (servidor embutido no próprio Express, na rota `/peerjs`) negocia as conexões **WebRTC**, e o áudio/vídeo trafega direto entre os navegadores.
- **Express + EJS** servem a página da sala; o front é JavaScript puro, sem framework.

## Estrutura do projeto

```
teams-clone/
├── server.js          # Express, Socket.IO, PeerServer e rotas
├── views/
│   └── rooms.ejs      # Página da sala de reunião
└── public/
    ├── script.js      # Cliente: mídia, chat, participantes e controles
    └── style.css      # Interface
```

## Limitações (sendo honesto)

- Sem autenticação: quem tiver o link da sala entra. Não use pra reunião sensível.
- Sem gravação, sem agendamento, sem histórico de chat — as salas são efêmeras e vivem só na memória do servidor.
- A mídia é em malha (peer-to-peer entre todos), então funciona bem com poucas pessoas; reunião grande pede um servidor de mídia (SFU), que não é o caso aqui.
- Compartilhar tela exige a câmera ativa nesta versão.

## Capturas da versão original (2023)

![Captura de Tela (16)](https://user-images.githubusercontent.com/78994881/214363495-c9331c83-984f-4822-ad07-7c43c10d139a.png)
![Captura de Tela (17)](https://user-images.githubusercontent.com/78994881/214363506-4667e727-834a-4538-af0c-7dd0f1a777d1.png)

https://user-images.githubusercontent.com/78994881/214360185-0451803c-76b3-4c6d-b744-e7aa62ab3d95.mp4

## Autor

**Benevanio Santos** — Engenheiro de Software, backend e integrações.

[![GitHub](https://img.shields.io/badge/GitHub-100000?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Benevanio)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/bene-tesla/)
[![Instagram](https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://www.instagram.com/bene_tesla_dev/)
[![Portfólio](https://img.shields.io/badge/Portf%C3%B3lio-000000?style=for-the-badge&logo=ko-fi&logoColor=white)](https://bene-tesla-dev.vercel.app/)

## Licença

[MIT](LICENSE)
