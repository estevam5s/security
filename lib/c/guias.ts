/* Texto simples: linha em branco separa parágrafos, "## " abre um título, "- " abre item de lista e "> " abre um exemplo de código. */
export type Guia = { id: string; titulo: string; resumo: string; tema: string; foto: string; data: string; texto: string; fonte?: [string, string] };
const D = "2026-12-30", CS = "https://cheatsheetseries.owasp.org/cheatsheets/";
export const GUIAS: Guia[] = [
  { id: "vazou-uma-chave", titulo: "Vazou uma chave no GitHub: o que fazer, na ordem certa", resumo: "Apagar o arquivo não resolve. O que conta é trocar a chave, e depois olhar o que foi feito com ela.", tema: "Resposta", foto: "cadeado", data: D, fonte: ["Gestão de segredos, OWASP", CS + "Secrets_Management_Cheat_Sheet.html"], texto: `O primeiro impulso é apagar o arquivo e enviar de novo. Só que o valor continua no histórico, nas cópias de quem já baixou e nos robôs que vigiam publicações. Trate a chave como pública desde o minuto em que ela subiu.

## 1. Troque antes de limpar

Entre no serviço, crie uma chave nova e revogue a antiga. Se o sistema está no ar, coloque a nova primeiro, confira se tudo funciona e só então revogue. A janela entre uma coisa e outra deve ser de minutos.

## 2. Veja o que foi feito com ela

Quase todo serviço mostra o uso recente. Procure acesso de lugar estranho, recurso criado sem motivo e gasto fora do normal. Em nuvem, olhe todas as regiões, porque quem invade costuma usar a que você não abre.

## 3. Tire do código

Leia o valor de uma variável de ambiente.

> const chave = process.env.CHAVE_DO_SERVICO

Coloque o arquivo .env no .gitignore e deixe um .env.example só com os nomes.

## 4. Só agora pense no histórico

Reescrever o histórico atrapalha quem trabalha no projeto e não desfaz as cópias. Com a chave revogada, ele vira questão de limpeza, não de urgência.

## 5. Impeça a próxima

- ligue a proteção de envio do GitHub, que recusa formatos conhecidos
- dê a cada chave o menor acesso possível
- anote quem é responsável por cada uma` },
  { id: "consulta-com-parametros", titulo: "Consulta com parâmetros: o fim da injeção de SQL", resumo: "Por que juntar texto é perigoso, o que o parâmetro muda e os casos em que ele não basta.", tema: "Código", foto: "tela", data: D, fonte: ["Prevenção de injeção de SQL, OWASP", CS + "SQL_Injection_Prevention_Cheat_Sheet.html"], texto: `O banco recebe uma frase e obedece. Se parte da frase veio da pessoa, ela escreveu parte da ordem.

## O problema em uma linha

> "SELECT * FROM contas WHERE email = '" + email + "'"

Quem digita uma aspa fecha o texto antes da hora. O que vier depois dela é comando.

## O que o parâmetro muda

> db.query("SELECT * FROM contas WHERE email = $1", [email])

A frase vai pronta, com um espaço reservado. O valor vai separado e nunca é lido como comando, tenha o que tiver dentro.

## Escapar aspas não é a mesma coisa

Trocar uma aspa por duas parece funcionar até aparecer um campo numérico, que não usa aspas, ou uma codificação diferente. O parâmetro resolve pela estrutura, não pela limpeza.

## Onde ele não entra

Nome de tabela, nome de coluna e direção da ordem não aceitam parâmetro. Nesses casos, use uma lista fechada.

> const coluna = { nome: "nome", data: "criado_em" }[pedido] ?? "nome"

## E com ORM?

O ORM já usa parâmetros, até alguém escrever uma consulta crua. Procure por raw, literal e unsafe no projeto.

## Uma segunda barreira

A conta que o site usa no banco não precisa criar nem apagar tabela. Com menos permissão, o erro que escapar causa menos dano.` },
  { id: "cabecalhos-em-uma-tarde", titulo: "Cabeçalhos de segurança em uma tarde", resumo: "Cinco linhas que quase não quebram nada, e uma que merece calma: a CSP.", tema: "Site", foto: "notebook", data: D, fonte: ["Cabeçalhos HTTP, OWASP", CS + "HTTP_Headers_Cheat_Sheet.html"], texto: `São instruções na resposta do servidor. O visitante não vê, mas o navegador obedece.

## Comece pelas que não quebram

> X-Content-Type-Options: nosniff
> Referrer-Policy: strict-origin-when-cross-origin
> Permissions-Policy: camera=(), microphone=(), geolocation=()
> Content-Security-Policy: frame-ancestors 'self'

Se o seu site usa câmera ou mapa com localização, tire esse item da lista antes de publicar.

## Depois, o HSTS

Confira se todos os subdomínios abrem em https. Só então envie.

> Strict-Transport-Security: max-age=31536000; includeSubDomains

Comece com um prazo curto, de um dia, e aumente. O navegador guarda a ordem, e voltar atrás demora o prazo que você escreveu.

## Por último, a política de conteúdo

A CSP diz de onde a página pode carregar scripts. Publique no modo de relatório e abra o site com o console à vista.

> Content-Security-Policy-Report-Only: default-src 'self'; object-src 'none'

Cada linha vermelha é algo que a política barraria. Ajuste até sobrar só o que não devia estar lá, e então tire o Report-Only.

## Cuidado com o atalho

Colocar unsafe-inline faz os avisos sumirem, e com eles quase toda a proteção contra script injetado. Prefira nonce ou hash.` },
  { id: "guardar-senha", titulo: "Como guardar a senha dos outros", resumo: "Resumo rápido não serve. O que usar, com que parâmetros e como migrar quem já está no banco.", tema: "Código", foto: "circuito", data: D, fonte: ["Armazenamento de senhas, OWASP", CS + "Password_Storage_Cheat_Sheet.html"], texto: `A regra é simples: você nunca deve conseguir ler a senha de ninguém. Se o banco vazar, quem pegar precisa gastar muito para descobrir cada uma.

## Por que não MD5 nem SHA-256 puro

São rápidos. Ótimo para conferir um arquivo, péssimo para senha: rapidez para você é rapidez para quem ataca.

## O que usar

- Argon2id, com pelo menos 19 MiB de memória, duas passadas e um fio
- scrypt, quando a Argon2 não estiver disponível
- bcrypt com custo 10 ou mais, em sistema antigo. Ele só lê os primeiros 72 bytes

O sal já vem junto nessas bibliotecas. Não invente o seu.

## Migrar sem pedir senha nova

Quando a pessoa entrar, você tem a senha em mãos por um instante. Confira do jeito antigo e, se bater, grave do jeito novo. Quem não entrar em alguns meses recebe um pedido de troca.

## O que atrapalha sem proteger

Exigir símbolo e troca a cada três meses produz Senha@1, Senha@2 e Senha@3. Prefira tamanho mínimo, recuse senhas já vazadas e ofereça a segunda etapa.` },
  { id: "pacote-com-falha", titulo: "O relatório mostrou um pacote com falha. Preciso correr?", resumo: "Três perguntas para separar o que é urgente do que pode esperar a próxima atualização.", tema: "Dependências", foto: "placa", data: D, fonte: ["Pacotes com falha, OWASP Top 10", "https://owasp.org/Top10/"], texto: `Um projeto comum tem centenas de pacotes. Lista longa assusta, e lista ignorada é pior. Faça três perguntas para cada um.

## 1. Ele vai para o ar?

Pacote de teste ou de montagem não roda no servidor. A falha ainda importa, porque ele roda na máquina de quem programa, mas o prazo é outro.

## 2. O caminho da falha existe no meu uso?

Leia o aviso. Se a falha está em ler arquivos XML e você só usa a parte de datas, o risco imediato é pequeno. Escreva isso na anotação do risco, para não refazer a conta no mês seguinte.

## 3. Existe versão corrigida perto da minha?

Se a correção está na mesma linha de versões, atualize e rode os testes.

> npm install pacote@4.17.21

Se a correção só existe em uma versão maior, veja o que mudou antes. É trabalho, então entra no planejamento.

## Quando ele veio de carona

O pacote com falha pode ter sido trazido por outro. Descubra por quem.

> npm ls pacote

Atualize o de cima. Se ele não andar, o campo overrides do package.json força a versão, com cuidado e com teste.

## O que não fazer

Rodar a correção automática com força, sem ler, troca versões maiores e pode quebrar o sistema para resolver algo que nem o atingia.` },
  { id: "provar-o-dominio", titulo: "Provar que o domínio é seu, por DNS ou por arquivo", resumo: "O passo que libera os testes ativos: onde colocar o código e o que conferir quando ele não aparece.", tema: "Site", foto: "cabos", data: D, texto: `Alguns testes pedem endereços que um visitante não pediria, como uma cópia do banco esquecida. Por isso só rodam em domínio confirmado.

## Pelo DNS

Crie um registro TXT na raiz do domínio, com o código que aparece no projeto.

> cyberguard=codigo-do-seu-projeto

É o melhor caminho quando você cuida do domínio, porque sobrevive à troca do site.

## Por arquivo

Publique um arquivo de texto só com o código, neste endereço.

> /.well-known/cyberguard.txt

Serve quando você cuida do site, mas não do DNS.

## Não apareceu

- o DNS pode levar de minutos a algumas horas para mudar
- confira se o painel do domínio não repetiu o nome, como exemplo.com.br.exemplo.com.br
- o arquivo precisa responder sem redirecionar e sem página de login
- só o código, sem aspas e sem outra linha

## Preciso manter?

Sim. A prova é conferida de novo antes de cada análise. Se ela sumir, os testes ativos param e o painel avisa.` },
  { id: "primeiras-horas", titulo: "As primeiras horas depois de uma invasão", resumo: "Conter, preservar, entender e avisar. O que fazer antes de sair apagando tudo.", tema: "Resposta", foto: "sombra", data: D, fonte: ["Comunicação de incidente, ANPD", "https://www.gov.br/anpd/pt-br"], texto: `O instinto é formatar o servidor. Isso apaga a prova e não fecha a porta por onde entraram.

## Contenha sem destruir

Tire o acesso externo da máquina, mas mantenha-a ligada. Suspenda as contas usadas e revogue sessões e chaves que ela conhecia.

## Preserve

Copie registros e faça uma imagem do disco antes de mexer. Anote horários e quem fez o quê. Essa linha do tempo vale mais do que a memória na semana seguinte.

## Entenda

- por onde entraram
- desde quando
- o que alcançaram a partir dali
- o que saiu

Sem resposta para a primeira pergunta, o sistema restaurado será invadido de novo.

## Avise

Se houve dado pessoal e o caso pode causar risco ou dano relevante às pessoas, a LGPD pede comunicação à ANPD e a quem foi atingido. O regulamento da ANPD fixa três dias úteis. Chame o jurídico no começo, não no fim.

## Volte com cuidado

Restaure de uma cópia anterior à invasão, corrija a entrada, troque todas as senhas e observe de perto por algumas semanas.` },
];
