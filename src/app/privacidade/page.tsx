import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { BRAND } from "@/lib/brand";
import { COMPANY, contactLine, ORDER_RETENTION_DAYS } from "@/lib/legal";

export const metadata: Metadata = { title: `Política de Privacidade — ${BRAND.searchName}` };

export default function Page() {
  return (
    <LegalPage title="Política de Privacidade">
      <p>
        Esta política explica quais dados pessoais o {BRAND.name} coleta, por que coleta, com quem compartilha e como você pode exercer seus
        direitos, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, a “LGPD”).
      </p>

      <h2>1. Quem trata os seus dados</h2>
      <ul>
        <li>
          <strong>Donos de estabelecimentos (assinantes):</strong> {COMPANY.legalName} é o <em>controlador</em> dos dados da sua conta e da sua
          assinatura.
        </li>
        <li>
          <strong>Clientes que fazem pedidos em um cardápio:</strong> o estabelecimento (restaurante, pizzaria, lanchonete etc.) é o{" "}
          <em>controlador</em> dos dados do pedido. O {BRAND.name} atua como <em>operador</em>: guarda e exibe esses dados só para que o
          estabelecimento receba e entregue o pedido.
        </li>
      </ul>

      <h2>2. Quais dados coletamos</h2>
      <p>Coletamos apenas o necessário para o serviço funcionar.</p>
      <ul>
        <li>
          <strong>Assinantes:</strong> nome, e-mail, senha (guardada só como código criptográfico irreversível), CPF ou CNPJ (exigido para emitir a
          cobrança), WhatsApp e os dados da loja que você cadastra (nome, endereço, horários, cardápio, fotos, chave Pix).
        </li>
        <li>
          <strong>Clientes dos cardápios:</strong> nome, telefone/WhatsApp, endereço de entrega (quando o pedido é para entrega), itens do pedido,
          forma de pagamento e observações.
        </li>
        <li>
          <strong>Dados técnicos:</strong> endereço IP e horário de acesso, usados só para segurança (por exemplo, bloquear tentativas repetidas de
          login).
        </li>
      </ul>
      <p>
        <strong>Não coletamos</strong> dados de cartão (pagamentos da assinatura são processados pelo Mercado Pago), não usamos ferramentas de rastreamento
        ou publicidade (como Google Analytics ou pixels de anúncios) dentro do sistema e <strong>não vendemos dados pessoais</strong>.
      </p>

      <h2>3. Para que usamos e com qual base legal</h2>
      <ul>
        <li>Prestar o serviço contratado: criar a loja, exibir o cardápio, registrar e mostrar pedidos (execução de contrato, art. 7º, V).</li>
        <li>Cobrar a mensalidade e cumprir obrigações fiscais (execução de contrato e obrigação legal, art. 7º, II e V).</li>
        <li>Proteger contas e o sistema contra fraudes e ataques (legítimo interesse e prevenção à fraude, art. 7º, IX, e art. 11, II, “g”).</li>
        <li>Responder a pedidos de suporte e avisar sobre mudanças importantes no serviço.</li>
      </ul>

      <h2>4. Com quem compartilhamos</h2>
      <ul>
        <li>
          <strong>O estabelecimento</strong> em que o cliente fez o pedido, que precisa dos dados para preparar e entregar.
        </li>
        <li>
          <strong>Mercado Pago</strong> (instituição de pagamento), que processa a cobrança das assinaturas.
        </li>
        <li>
          <strong>Anthropic</strong> (inteligência artificial), somente se o assinante usar a importação automática do cardápio: as fotos ou o texto do
          cardápio são enviadas para leitura e não são guardadas pelo {BRAND.name}.
        </li>
        <li>
          <strong>Railway</strong> (hospedagem), onde o sistema e o banco de dados ficam armazenados.
        </li>
        <li>
          <strong>WhatsApp (Meta)</strong>, somente quando o próprio cliente decide enviar o pedido pelo WhatsApp do estabelecimento.
        </li>
        <li>Autoridades públicas, quando houver obrigação legal ou ordem judicial.</li>
      </ul>
      <p>
        Alguns desses fornecedores podem armazenar dados em servidores fora do Brasil. Nesses casos, a transferência ocorre para cumprir o contrato e
        com fornecedores que adotam medidas de segurança compatíveis com a LGPD (art. 33).
      </p>

      <h2>5. Cookies e armazenamento no aparelho</h2>
      <p>Usamos apenas o estritamente necessário para o site funcionar:</p>
      <ul>
        <li>
          <strong>Cookie de sessão</strong> (<code>cardapio_session</code>): mantém o dono da loja conectado ao painel. É protegido (HttpOnly e
          Secure) e expira em até 14 dias.
        </li>
        <li>
          <strong>Armazenamento local do navegador</strong>: guarda o carrinho e a lista “Meus pedidos” no próprio aparelho do cliente, para ele
          acompanhar seus pedidos. Você pode apagar a qualquer momento limpando os dados do site no navegador.
        </li>
      </ul>
      <p>Não usamos cookies de publicidade, de rastreamento ou de terceiros.</p>
      <p>
        <strong>Estatísticas de acesso</strong>: nas páginas de venda e no cardápio de exemplo contamos visitas e cliques nos botões principais,
        sem cookies e sem guardar o seu IP. Cada visitante vira um código que muda todo dia e não permite saber quem é. Guardamos só a página,
        a origem da visita (por exemplo, Instagram ou Google) e o tipo de aparelho, por até 13 meses, para saber se a divulgação está funcionando.
      </p>

      <h2>6. Por quanto tempo guardamos</h2>
      <ul>
        <li>
          <strong>Dados pessoais dos clientes nos pedidos</strong> (nome, telefone e endereço) são anonimizados automaticamente após{" "}
          {ORDER_RETENTION_DAYS} dias. O estabelecimento continua vendo os totais e os itens, sem identificar a pessoa.
        </li>
        <li>
          <strong>Conta do assinante e dados da loja</strong>: enquanto a conta existir. Ao excluir a conta, tudo é apagado do banco de dados
          principal na hora, e some das cópias de segurança em poucos dias, quando elas são substituídas.
        </li>
        <li>
          <strong>Registros de cobrança</strong>: pelo prazo exigido pela legislação fiscal (em geral, 5 anos), mantidos pelo Mercado Pago.
        </li>
      </ul>

      <h2>7. Como protegemos</h2>
      <p>
        Conexão sempre criptografada (HTTPS), senhas com hash forte (bcrypt), sessões com expiração, cada loja acessa somente os próprios dados,
        limite de tentativas de login e de envio de pedidos, proteção contra ataques comuns da web (XSS, CSRF, injeção de SQL), validação de todos os
        dados no servidor, verificação do tipo real das imagens enviadas e cópias de segurança diárias do banco de dados.
      </p>

      <h2>8. Seus direitos</h2>
      <p>
        Pela LGPD (art. 18), você pode pedir a qualquer momento: confirmação de que tratamos seus dados, acesso, correção, anonimização ou exclusão,
        portabilidade, informação sobre compartilhamento e revogação de consentimento.
      </p>
      <ul>
        <li>
          <strong>Assinantes</strong> podem corrigir os dados no painel e pedir a <strong>exclusão da conta</strong> ao nosso suporte pelo WhatsApp (link em <em>Painel → Minha conta</em>).
        </li>
        <li>
          <strong>Clientes dos cardápios</strong> podem falar diretamente com o estabelecimento ou com a gente pelo contato abaixo; repassaremos o
          pedido ao estabelecimento quando for o caso.
        </li>
      </ul>
      <p>
        Respondemos em até 15 dias. Se não ficar satisfeito, você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
      </p>

      <h2>9. Crianças e adolescentes</h2>
      <p>
        A assinatura é destinada a estabelecimentos comerciais. Não coletamos intencionalmente dados de crianças. Menores de 18 anos só podem
        contratar com a autorização e a participação dos pais ou responsáveis legais.
      </p>

      <h2>10. Contato e mudanças</h2>
      <p>
        Encarregado de dados e contato: {COMPANY.legalName} — {contactLine()}. Se esta política mudar de forma relevante, avisaremos no painel ou por
        e-mail antes de a mudança valer.
      </p>
    </LegalPage>
  );
}
