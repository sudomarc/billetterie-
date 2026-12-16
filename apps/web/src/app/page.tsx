import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <header className="border-b border-gray-200 bg-white">
        <div className="container-main py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-blue-600">Billetterie CARBONE</h1>
          <nav className="flex items-center gap-4">
            <Link href="/events" className="text-gray-700 hover:text-blue-600 font-medium">
              Événements
            </Link>
            <Link href="/login" className="btn-secondary">
              Connexion
            </Link>
          </nav>
        </div>
      </header>

      <section className="py-20 bg-gradient-to-b from-blue-50 to-white">
        <div className="container-main text-center">
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
            Vos billets, <span className="text-blue-600">simplement</span>
          </h2>
          <p className="text-xl text-gray-600 mb-10 max-w-2xl mx-auto">
            Découvrez des événements, achetez vos billets en quelques clics,
            et présentez votre QR code à l&apos;entrée. Rapide, sécurisé, sans stress.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/events" className="btn-primary text-lg px-8 py-3">
              Voir les événements
            </Link>
            <Link href="/organizers" className="btn-secondary text-lg px-8 py-3">
              Devenir organisateur
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 container-main">
        <h3 className="text-2xl font-bold text-center mb-12">Comment ça marche</h3>
        <div className="grid md:grid-cols-3 gap-8">
          <div className="card p-6 text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-blue-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <h4 className="text-xl font-semibold mb-2">Découvrez</h4>
            <p className="text-gray-600">Parcourez les événements près de chez vous ou par catégorie.</p>
          </div>
          <div className="card p-6 text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-green-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </div>
            <h4 className="text-xl font-semibold mb-2">Achetez</h4>
            <p className="text-gray-600">Sélectionnez vos billets, payez via Orange Money ou MTN Mobile Money.</p>
          </div>
          <div className="card p-6 text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-purple-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h4 className="text-xl font-semibold mb-2">Profitez</h4>
            <p className="text-gray-600">Présentez votre QR code à l&apos;entrée, c&apos;est tout !</p>
          </div>
        </div>
      </section>

      <footer className="border-t border-gray-200 bg-white py-8">
        <div className="container-main text-center text-gray-500 text-sm">
          <p>© 2024 Billetterie CARBONE. Tous droits réservés.</p>
          <div className="flex justify-center gap-6 mt-2">
            <Link href="/legal" className="hover:text-blue-600">Mentions légales</Link>
            <Link href="/privacy" className="hover:text-blue-600">Confidentialité</Link>
            <Link href="/terms" className="hover:text-blue-600">CGU</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}