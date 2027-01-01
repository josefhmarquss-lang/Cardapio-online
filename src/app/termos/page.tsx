import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { BRAND } from "@/lib/brand";
import { COMPANY, contactLine } from "@/lib/legal";
import { PLANS, PROMO, TRIAL_DAYS } from "@/lib/plans";
import { money } from "@/lib/format";

export const metadata: Metadata = { title: `Termos de Uso — ${BRAND.searchName}` };

export default function Page() {
  return (
    <LegalPage title="Termos de Uso">
      <p>
        Estes termos regulam o uso do {BRAND.name}, plataforma de cardápio digital oferecida por {COMPANY.legalName}. Ao criar uma conta, você
        declara que leu e concorda com estes termos e com a <a href="/privacidade">Política de Privacidade</a>.
      </p>

      <h2>1. O serviço</h2>
      <p>
        O {BRAND.name} permite que estabelecimentos de alimentação publiquem um cardápio online, recebam pedidos (pelo sistema e pelo WhatsApp),
        mostrem a chave e o QR Code Pix da própria loja e acompanhem os pedidos em um painel. <strong>Não intermediamos pagamentos dos pedidos</strong>:
        o valor pago pelo cliente vai direto para o estabelecimento, sem comissão da plataforma.
      </p>

      <h2>2. Cadastro</h2>
      <ul>
        <li>Para assinar, é preciso ser maior de 18 anos ou estar devidamente representado ou autorizado pelos pais ou responsáveis.</li>
        <li>Você deve informar dados verdadeiros e mantê-los atualizados.</li>
        <li>Você é responsável por guardar sua senha e por tudo que for feito com a sua conta.</li>
      </ul>

      <h2>3. Planos, teste grátis e pagamento</h2>
      <ul>
        <li>
          Plano Essencial: {money(PLANS.essencial.price_cents)}/mês, até {PLANS.essencial.max_products} produtos. Plano Profissional:{" "}
          {money(PLANS.profissional.price_cents)}/mês, produtos ilimitados.
        </li>
        <li>
          Plano anual, pago uma vez por ano: Essencial {money(PLANS.essencial.annual_cents)}/ano e Profissional {money(PLANS.profissional.annual_cents)}/ano. A
          renovação é anual e, como no mensal, não há fidelidade além do período já pago.
        </li>
        <li>
          Promoção de lançamento, para as primeiras {PROMO.slots} lojas que assinarem o Essencial mensal pelo site: {money(PROMO.price_cents)}/mês nas {PROMO.months}{" "}
          primeiras mensalidades; depois, o preço normal de {money(PLANS.essencial.price_cents)}/mês. Trocar de plano ou de ciclo encerra a promoção.
        </li>
        {TRIAL_DAYS > 0 && <li>Novas contas têm {TRIAL_DAYS} dias grátis. Nada é cobrado se você cancelar dentro desse período.</li>}
        <li>A mensalidade é paga pelo Mercado Pago, por Pix, boleto ou cartão, e não há fidelidade.</li>
        <li>Se a mensalidade ficar em atraso, o painel e o cardápio podem ser suspensos até a regularização. Os dados não são apagados por atraso.</li>
        <li>Preços podem mudar, com aviso de pelo menos 30 dias antes de valer para quem já é assinante.</li>
      </ul>
      <p>
        As regras de cancelamento e devolução estão na <a href="/reembolso">Política de Cancelamento e Reembolso</a>.
      </p>

      <h2>4. Responsabilidades do estabelecimento</h2>
      <ul>
        <li>
          Os produtos, preços, descrições, fotos, horários, taxas e a entrega são de responsabilidade exclusiva do estabelecimento, inclusive perante
          seus clientes (Código de Defesa do Consumidor) e órgãos sanitários.
        </li>
        <li>
          Use apenas fotos, logos e textos que sejam seus ou que você tenha autorização para usar. Não publique imagens de terceiros sem permissão.
        </li>
        <li>
          Sobre os dados dos seus clientes, o estabelecimento é o controlador (LGPD): use-os apenas para atender os pedidos e respeite os direitos
          dos titulares.
        </li>
        <li>Anuncie só o que pode cumprir: preços, prazos e promoções exibidos no cardápio devem ser verdadeiros.</li>
      </ul>

      <h2>5. Usos proibidos</h2>
      <ul>
        <li>Vender produtos ilegais ou cuja venda online seja proibida.</li>
        <li>Publicar conteúdo enganoso, ofensivo, discriminatório ou que viole direitos de terceiros.</li>
        <li>Tentar acessar dados de outras lojas, burlar limites do plano, sobrecarregar ou atacar o sistema.</li>
      </ul>
      <p>O descumprimento pode levar à suspensão ou ao encerramento da conta.</p>

      <h2>6. Disponibilidade e limites de responsabilidade</h2>
      <p>
        Trabalhamos para manter o serviço no ar e com cópias de segurança diárias, mas nenhum sistema funciona 100% do tempo. Podem ocorrer pausas
        para manutenção ou falhas de fornecedores (hospedagem, internet, WhatsApp). Não nos responsabilizamos por lucros cessantes ou por
        problemas na relação entre o estabelecimento e seus clientes. Nada nestes termos afasta direitos garantidos ao consumidor por lei.
      </p>

      <h2>7. Propriedade</h2>
      <p>
        O sistema, a marca e o código do {BRAND.name} pertencem a {COMPANY.legalName}. O conteúdo que você cadastra (cardápio, fotos, logo)
        continua sendo seu; você nos autoriza a exibi-lo apenas para prestar o serviço.
      </p>

      <h2>8. Cancelamento e exclusão</h2>
      <p>
        Você pode cancelar a assinatura a qualquer momento em <em>Painel → Assinatura</em>. Para excluir a conta e todos os dados, fale com o nosso suporte pelo WhatsApp (o link fica em <em>Painel → Minha conta</em>).
      </p>

      <h2>9. Leis aplicáveis</h2>
      <p>
        Estes termos seguem as leis brasileiras, em especial o Código Civil, o Código de Defesa do Consumidor (Lei nº 8.078/1990), o Marco Civil da
        Internet (Lei nº 12.965/2014) e a LGPD (Lei nº 13.709/2018). Fica eleito o foro do domicílio do contratante
        {COMPANY.city ? ` ou, quando a lei permitir, o de ${COMPANY.city}` : ""}.
      </p>

      <h2>10. Contato</h2>
      <p>
        {COMPANY.legalName} — {contactLine()}.
      </p>
    </LegalPage>
  );
}
