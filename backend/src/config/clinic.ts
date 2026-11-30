/**
 * Informações da clínica que a Bia usa para responder aos pacientes.
 * ✏️ EDITE AQUI com os dados reais da Sorriso Perfeito (os valores abaixo são de exemplo).
 *
 * Procedimentos, preços, dentistas e horários ficam no banco de dados
 * (veja prisma/seed.ts ou abra `npm run db:studio`).
 */
export const clinicInfo = {
  address: 'Av. Paulista, 1000, sala 52 — Bela Vista, São Paulo/SP',
  phone: '(11) 3000-0000',
  whatsapp: '(11) 99999-0000',

  payment: {
    pix: 'Pix com 5% de desconto à vista',
    cards: 'Cartão de débito e crédito (Visa, Mastercard, Elo); crédito em até 10x sem juros acima de R$ 500',
    other: 'Boleto parcelado para tratamentos de ortodontia e implantes, mediante análise',
  },

  /** Convênios aceitos. Para outros, a Bia orienta a falar com a recepção. */
  insurances: ['Amil Dental', 'Bradesco Dental', 'SulAmérica Odonto', 'OdontoPrev'],

  /** Situações em que a Bia orienta procurar atendimento imediato. */
  emergencyGuidance:
    'Em caso de dor muito forte, inchaço no rosto com febre, sangramento que não para ou trauma (dente quebrado/arrancado), ' +
    'oriente ligar imediatamente para a clínica no telefone fixo ou procurar um pronto-socorro odontológico.',
} as const;
