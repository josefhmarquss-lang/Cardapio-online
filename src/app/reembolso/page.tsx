import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { BRAND } from "@/lib/brand";
import { contactLine } from "@/lib/legal";
import { TRIAL_DAYS } from "@/lib/plans";

export const metadata: Metadata = { title: `Cancelamento e Reembolso — ${BRAND.name}` };

export default function Page() {
  return (
    <LegalPage title="Política de Cancelamento e Reembolso">
      <h2>Teste grátis</h2>
      <p>
        {TRIAL_DAYS > 0
          ? `Toda conta nova tem ${TRIAL_DAYS} dias grátis. Se cancelar dentro desse prazo, nada é cobrado.`
          : "No momento não há período de teste grátis."}
      </p>

      <h2>Sem fidelidade</h2>
      <p>
        Você pode cancelar quando quiser, sozinho, em <em>Painel → Assinatura</em>. Não há multa. Depois do cancelamento, o painel e o cardápio
        continuam funcionando até o fim do período já pago.
      </p>

      <h2>Direito de arrependimento (7 dias)</h2>
      <p>
        Se você se arrepender em até 7 dias depois do <strong>primeiro pagamento</strong>, devolvemos 100% do valor pago, conforme o art. 49 do
        Código de Defesa do Consumidor.
      </p>

      <h2>Demais mensalidades</h2>
      <p>
        Fora do prazo de arrependimento, a mensalidade do mês em andamento não é devolvida de forma proporcional, mas você continua usando o
        serviço até o fim do período pago e não haverá novas cobranças.
      </p>

      <h2>Cobranças indevidas</h2>
      <p>Cobranças em duplicidade ou feitas por erro nosso são devolvidas integralmente.</p>

      <h2>Como pedir</h2>
      <p>
        Fale com a gente ({contactLine()}) informando o e-mail da conta. A devolução é feita pelo mesmo meio de pagamento em até 10 dias úteis
        após a confirmação.
      </p>

      <h2>Pedidos feitos nos cardápios</h2>
      <p>
        O {BRAND.name} não recebe o pagamento dos pedidos: o cliente paga diretamente ao estabelecimento. Trocas, cancelamentos e devoluções de
        pedidos devem ser tratados com o próprio estabelecimento.
      </p>
    </LegalPage>
  );
}
