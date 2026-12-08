export const documentKinds = {
  ipva: "IPVA",
  licensing: "Licenciamento",
  crlv: "CRLV",
  transfer: "Transferência de propriedade",
  plate: "Emplacamento",
  other: "Outra obrigação",
} as const;
export const claimKinds = {
  collision: "Colisão",
  theft: "Roubo ou furto",
  damage: "Danos",
  assistance: "Assistência",
  other: "Outro",
} as const;
export const claimStates = {
  registered: "Registrado",
  review: "Em análise",
  service: "Em atendimento",
  resolved: "Resolvido",
  closed: "Encerrado",
} as const;
export const paymentMethods = {
  single: "À vista",
  installments: "Parcelado",
} as const;
export const policyEndings = {
  cancelled: "Cancelamento",
  ended: "Encerramento antecipado",
} as const;
type Term = {
  startsOn: string;
  endsOn: string;
  endedOn: string | null;
  ending: string | null;
};
export function policyStatus(policy: Term, today: string) {
  if (policy.endedOn && policy.endedOn <= today)
    return policy.ending === "cancelled" ? "Cancelada" : "Encerrada";
  if (today < policy.startsOn) return "Futura";
  if (today > policy.endsOn) return "Encerrada";
  const end = policy.endedOn ?? policy.endsOn;
  return Date.parse(end) - Date.parse(today) <= 30 * 86400000
    ? "Próxima do término"
    : "Vigente";
}
type Payment = {
  id: string;
  number: number;
  dueOn: string | null;
  expectedCents: number | null;
  paidOn: string | null;
  paidCents: number | null;
  policyId: string | null;
  obligationId: string | null;
};
export function paymentSummary(rows: Payment[], today: string) {
  const pending = rows.filter((row) => !row.paidOn);
  const expected =
    rows.length && rows.every((row) => row.expectedCents !== null)
      ? rows.reduce((sum, row) => sum + (row.expectedCents ?? 0), 0)
      : null;
  const paidRows = rows.filter((row) => row.paidOn);
  const knownPaid = paidRows.filter((row) => row.paidCents !== null);
  const paid = knownPaid.length
    ? knownPaid.reduce((sum, row) => sum + (row.paidCents ?? 0), 0)
    : paidRows.length
      ? null
      : 0;
  const balance =
    rows.length && pending.every((row) => row.expectedCents !== null)
      ? pending.reduce((sum, row) => sum + (row.expectedCents ?? 0), 0)
      : null;
  const next = pending
    .filter((row) => row.dueOn)
    .sort((a, b) => a.dueOn!.localeCompare(b.dueOn!))[0];
  return {
    expected,
    paid,
    balance,
    next,
    pending: pending.length,
    paidCount: paidRows.length,
    unknownPaid: paidRows.length - knownPaid.length,
    overdue: pending.filter((row) => row.dueOn && row.dueOn < today).length,
  };
}
export function obligationStatus(
  record: {
    completedOn: string | null;
    expectedCents: number | null;
    dueOn: string | null;
  },
  payment: ReturnType<typeof paymentSummary>,
  today: string,
) {
  if (record.completedOn) return "Regularizada";
  if (payment.paidCount) {
    const expected = record.expectedCents ?? payment.expected;
    if (
      payment.pending ||
      (expected !== null &&
        payment.paid !== null &&
        payment.paid < expected &&
        !payment.unknownPaid)
    )
      return "Pagamento parcial";
    if (payment.unknownPaid) return "Pagamento sem valor informado";
    return "Paga · regularização pendente";
  }
  return record.dueOn && record.dueOn < today ? "Vencida" : "Pendente";
}
export function insuranceUpcoming(
  data: {
    policies: (Term & { id: string; insurer: string })[];
    obligations: {
      id: string;
      title: string;
      dueOn: string | null;
      expectedCents: number | null;
      completedOn: string | null;
    }[];
    payments: Payment[];
  },
  today: string,
) {
  const current = data.policies.find((row) =>
    ["Vigente", "Próxima do término"].includes(policyStatus(row, today)),
  );
  const obligations = data.obligations.filter((row) => !row.completedOn);
  const rows = [
    ...(current
      ? [
          {
            id: current.id,
            title: "Renovação do seguro",
            detail: current.insurer,
            day: current.endedOn ?? current.endsOn,
            cents: undefined,
            tab: "seguro",
            action: "policy",
          },
        ]
      : []),
    ...obligations.map((row) => ({
      id: row.id,
      title: row.title,
      detail: obligationStatus(
        row,
        paymentSummary(
          data.payments.filter((p) => p.obligationId === row.id),
          today,
        ),
        today,
      ),
      day: row.dueOn,
      cents: row.expectedCents,
      tab: "documentacao",
      action: "obligation",
    })),
    ...data.payments
      .filter((row) => !row.paidOn)
      .map((row) => ({
        id: row.id,
        title: row.policyId ? "Parcela do seguro" : "Parcela documental",
        detail: "Parcela " + row.number,
        day: row.dueOn,
        cents: row.expectedCents,
        tab: row.policyId ? "seguro" : "documentacao",
        action: "payment",
      })),
  ];
  return rows.sort((a, b) => (a.day ?? "9999").localeCompare(b.day ?? "9999"));
}
