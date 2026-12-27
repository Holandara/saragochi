# Página do celular

Mostra o dia no formato de painel: passos, água, foco, pausas, academia e refeições. Os dados e a roupa do gatinho vêm do aparelho por Bluetooth. As refeições entram por foto, da câmera ou da galeria, e o total do dia volta para o aparelho. No iPhone, abra no **Bluefy**.
Água é anotada no próprio aparelho.

Angular 21. Os ícones são desenhados pixel a pixel em `src/app/icone.ts`.

## Rodar no PC
1. `npm install`
2. `npm start` e abra http://localhost:4200

Assim a leitura da foto e a cópia do histórico não funcionam, porque as funções em `netlify/functions` só rodam no Netlify. O resto da página funciona.

Não use `styles` dentro dos componentes: a regra de segurança do `netlify.toml` bloqueia. Todo o visual fica em `src/styles.css`.

## Colocar no ar
1. Crie uma chave grátis em https://aistudio.google.com/apikey
2. No Netlify, importe o repositório. O `netlify.toml` já traz a configuração.
3. Em *Site configuration > Environment variables*, crie:
   - `GEMINI_API_KEY`: a chave do passo 1
   - `SENHA_APP`: uma senha sua, longa. Sem ela, qualquer pessoa com o endereço gastaria a sua cota. Ela também protege o histórico.
   - `MODELO_IA` (opcional): outro modelo do Gemini. Padrão: `gemini-3.5-flash-lite`
4. Publique de novo, abra o endereço no Bluefy e toque em Conectar. O código aparece no aparelho em Ajustes > Celular.

A chave fica só no Netlify. Nunca a coloque no repositório.

## Para onde vão os dados
- O histórico fica no navegador do celular e, com a senha do app preenchida, também no Netlify Blobs (loja `saragochi`): refeições, miniaturas, treinos, atividade, metas, nome e roupa do gatinho. A senha e o código do aparelho não vão. Em outro celular, digite a senha em Ajustes e tudo volta.
- Dois celulares se juntam sem um apagar o outro. Vale a edição mais recente de cada refeição. As regras estão em `src/app/juntar.mjs`, usado pela página e pela função `dados.mjs`.
- O celular guarda as 40 miniaturas mais novas; as antigas vêm do Netlify quando o dia é aberto. A foto grande não é guardada.
- Para apagar tudo do Netlify, apague a loja em *Blobs*, no painel do site, e limpe os dados da página em cada celular, senão ela envia de novo.
- O aparelho recebe só os totais do dia.
- Os treinos são marcados no aparelho. A página copia os últimos 64 dias a cada conexão e guarda o histórico. De passos, água, foco e pausas o aparelho lembra 6 dias: conecte pelo menos uma vez por semana para não perder nenhum.
- A foto, reduzida e sem localização, passa pela função do Netlify e vai para o Gemini. Na camada grátis, o Google pode usar o conteúdo para melhorar os produtos dele.

## Protocolo Bluetooth
Serviço `7b1d0001-9a4e-4c57-8f2b-5e0c4a7d6310`. Números em little-endian.

Estado (`...0002`, leitura e aviso): versão (3) e liberado (0 ou 1). Quando liberado, vêm mais 74 bytes: nome (9), u32 dia do último treino, 2 × u32 com os 64 dias até ele (bit 0 = ele), u16 semanas seguidas na meta, u8 treinos na semana dele, u8 meta por semana, u32 dia de hoje, u16 meta de passos, u8 dias anteriores válidos, hoje e os 6 dias anteriores do mais antigo ao mais novo (cada um: u16 passos, u8 copos, u8 pausas, u8 blocos de foco) e 7 × i8 com a roupa (cabeça, rosto, pescoço, blusa, calça, pés, pelo: linha do `gato.png`, ou -1).

Comandos (`...0003`, escrita). Só `P` vale antes de liberar; após 8 códigos errados, é preciso religar o aparelho.

| Byte 0 | Resto | Efeito |
|---|---|---|
| `P` | 4 algarismos | Libera a conexão |
| `T` | u32: segundos desde 2000, hora local | Acerta o relógio |
| `G` | u8 de 1 a 7 | Meta de treinos por semana |
| `R` | u32 dia desde 2000, u8 refeições, u16 proteína, u16 fibra, u16 meta de proteína, u16 meta de fibra | Total do dia. Repetir não premia de novo |

