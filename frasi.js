// Catalogo di tutte le frasi che l'app dice a voce.
// Ogni chiave può avere una clip registrata in audio/<chiave>.mp3 (elencata in audio/elenco.json);
// se la clip non c'è, la voce di sistema legge il testo qui sotto.
// Nessuna frase viene composta al volo: per cambiare cosa si sente, si cambia solo questo file.

export const FRASI = {
  // Numeri: ripetizioni e conto alla rovescia
  n1: 'Uno.',
  n2: 'Due.',
  n3: 'Tre.',
  n4: 'Quattro.',
  n5: 'Cinque.',
  n6: 'Sei.',
  n7: 'Sette.',
  n8: 'Otto.',
  n9: 'Nove.',
  n10: 'Dieci.',
  n11: 'Undici.',
  n12: 'Dodici.',
  n13: 'Tredici.',
  n14: 'Quattordici.',
  n15: 'Quindici.',
  n16: 'Sedici.',
  n17: 'Diciassette.',
  n18: 'Diciotto.',
  n19: 'Diciannove.',
  n20: 'Venti.',

  // Preparazione dell'attrezzo: una per esercizio
  // L'ordine dell'allenamento è: lat machine, squat, panca.
  prep_lat: 'Si comincia. Lat machine. Regola il fermo sulle cosce e scegli un peso leggero. Quando sei pronto, tocca Inizia la serie.',
  prep_squat: 'Ora lo squat a corpo libero. Ti basta uno spazio libero di due passi. Quando sei pronto, tocca Inizia la serie.',
  prep_panca: 'Ora la panca con manubri. Trova una panca piana e due manubri leggeri. Quando sei pronto, tocca Inizia la serie.',

  // Durante la serie
  via: 'Via!',
  meta_a: 'Metà serie.',
  meta_b: 'Sei a metà.',
  ancora: 'Ancora una.',

  // Recupero
  rec_a: 'Serie finita. Ottimo lavoro. Respira con calma. Quando sei pronto, tocca Inizia la serie.',
  rec_b: 'Fatto. Bel controllo. Respira e recupera. Quando sei pronto, tocca Inizia la serie.',
  rec_c: 'Serie finita. Bene così. Prenditi il tuo tempo. Quando sei pronto, tocca Inizia la serie.',
  rec_finito: 'Recupero finito. Quando sei pronto, tocca Inizia la serie.',

  // Pausa e preferenze
  pausa: 'Pausa. Per ripartire, tocca Riprendi.',
  riprendi: 'Si riparte.',
  voce_attiva: 'Voce attiva.',
  prova: 'Ciao! Sono la voce del tuo allenamento. Mi senti bene?',

  // Riepilogo
  fine_ok: 'Allenamento finito! Ottimo lavoro, ci vediamo alla prossima.',
  fine_parziale: 'Allenamento terminato. Va bene così.',
};
