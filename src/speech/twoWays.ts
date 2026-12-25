/**
 * Words that are spelt the same but said differently. The picture decides which one a
 * board says. With no library picture, the first way is used until the teacher picks.
 */
export interface Way {
  /** Part of the recording's file name, so changing it means recording again. */
  id: string
  /** Shows a teacher which one it is, without needing phonetics. */
  hint: string
  /** How Amazon Polly is told to say it, in its Australian English symbols. */
  ipa: string
  /** Pictures that mean this one. The first way also covers every picture not listed. */
  pictures?: number[]
}

export const TWO_WAYS: Record<string, [Way, Way]> = {
  bow: [
    { id: 'ribbon', hint: 'tie a bow', ipa: 'bəʊ' },
    { id: 'bend', hint: 'bow to the crowd', ipa: 'baʊ', pictures: [39136] },
  ],
  close: [
    { id: 'shut', hint: 'close the door', ipa: 'kləʊz' },
    { id: 'near', hint: 'close to me', ipa: 'kləʊs', pictures: [30383, 36758] },
  ],
  console: [
    { id: 'games', hint: 'a games console', ipa: 'ˈkɒn.səʊl' },
    { id: 'comfort', hint: 'console a friend', ipa: 'kən.ˈsəʊl', pictures: [25986, 31209, 39678] },
  ],
  content: [
    { id: 'happy', hint: 'feeling content', ipa: 'kən.ˈtɛnt' },
    { id: 'inside', hint: 'the content of a book', ipa: 'ˈkɒn.tɛnt', pictures: [5439] },
  ],
  lead: [
    { id: 'guide', hint: 'lead the way', ipa: 'li:d' },
    { id: 'metal', hint: 'lead is a metal', ipa: 'lɛd' },
  ],
  live: [
    { id: 'home', hint: 'live in a house', ipa: 'lɪv' },
    { id: 'now', hint: 'a live show', ipa: 'laɪv' },
  ],
  minute: [
    { id: 'time', hint: 'wait a minute', ipa: 'ˈmɪ.nɪt' },
    { id: 'tiny', hint: 'very small', ipa: 'maɪ.ˈnju:t' },
  ],
  object: [
    { id: 'thing', hint: 'an object to hold', ipa: 'ˈɒb.d͡ʒɛkt' },
    { id: 'disagree', hint: 'object to a plan', ipa: 'əb.ˈd͡ʒɛkt', pictures: [16004, 16007, 24751] },
  ],
  present: [
    { id: 'gift', hint: 'a birthday present', ipa: 'ˈpɹɛ.zənt' },
    { id: 'show', hint: 'present to the class', ipa: 'pɹɪ.ˈzɛnt', pictures: [9870, 11308, 16823, 31902, 39430] },
  ],
  project: [
    { id: 'work', hint: 'a school project', ipa: 'ˈpɹɒ.d͡ʒɛkt' },
    { id: 'screen', hint: 'project onto a screen', ipa: 'pɹə.ˈd͡ʒɛkt', pictures: [8201] },
  ],
  protest: [
    { id: 'march', hint: 'a protest march', ipa: 'ˈpɹəʊ.tɛst' },
    { id: 'complain', hint: 'protest about it', ipa: 'pɹə.ˈtɛst', pictures: [27469, 27471] },
  ],
  read: [
    { id: 'now', hint: 'read a book today', ipa: 'ɹi:d' },
    { id: 'past', hint: 'read it yesterday', ipa: 'ɹɛd' },
  ],
  record: [
    { id: 'save', hint: 'record a video', ipa: 'ɹɪ.ˈkɔːd' },
    { id: 'disc', hint: 'play a record', ipa: 'ˈɹɛ.kɔːd', pictures: [9187] },
  ],
  refuse: [
    { id: 'no', hint: 'refuse to go', ipa: 'ɹɪ.ˈfju:z' },
    { id: 'rubbish', hint: 'put refuse in the bin', ipa: 'ˈɹɛ.fju:s' },
  ],
  row: [
    { id: 'line', hint: 'row a boat, or sit in a row', ipa: 'ɹəʊ' },
    { id: 'argue', hint: 'a noisy argument', ipa: 'ɹaʊ' },
  ],
  separate: [
    { id: 'split', hint: 'separate the colours', ipa: 'ˈsɛ.pə.ɹeɪt' },
    { id: 'apart', hint: 'in separate rooms', ipa: 'ˈsɛ.pɹət' },
  ],
  sow: [
    { id: 'seeds', hint: 'sow the seeds', ipa: 'səʊ' },
    { id: 'pig', hint: 'a mother pig', ipa: 'saʊ' },
  ],
  tear: [
    { id: 'rip', hint: 'tear the paper', ipa: 'tɛə' },
    { id: 'cry', hint: 'a tear when you cry', ipa: 'tɪə', pictures: [14252] },
  ],
  use: [
    { id: 'do', hint: 'use a pencil', ipa: 'ju:z' },
    { id: 'purpose', hint: 'what’s the use?', ipa: 'ju:s', pictures: [17036] },
  ],
  wind: [
    { id: 'weather', hint: 'a strong wind', ipa: 'wɪnd' },
    { id: 'turn', hint: 'wind it up', ipa: 'waɪnd' },
  ],
}
