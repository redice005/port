import { MessageCircle } from "lucide-react";

// Update this if the support number ever changes.
const WHATSAPP_NUMBER = "254781560029";
const DEFAULT_MESSAGE = "Hi Portlink Kenya, I have a question about my order.";

function buildWhatsAppUrl(message: string = DEFAULT_MESSAGE) {
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encoded}`;
}

export function WhatsAppButton() {
  return (
    <a
      href={buildWhatsAppUrl()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform hover:scale-105 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366] md:h-16 md:w-16"
    >
      <MessageCircle className="h-7 w-7 md:h-8 md:w-8" strokeWidth={2.25} />
      <span className="sr-only">Chat with us on WhatsApp</span>
    </a>
  );
}
