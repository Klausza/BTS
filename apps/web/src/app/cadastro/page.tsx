import { redirect } from 'next/navigation';

/** A compra não exige mais conta: nome e WhatsApp são pedidos direto na tela da rifa. */
export default function CadastroPage() {
  redirect('/');
}
