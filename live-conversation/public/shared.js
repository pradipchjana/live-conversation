export const languages=Object.freeze({'kn-IN':'Kannada','hi-IN':'Hindi','bn-IN':'Bengali','ta-IN':'Tamil','te-IN':'Telugu'});
export const samples=[
  ['ಯಾವ ಸಿನಿಮಾಗೆ ಟಿಕೆಟ್ ಬೇಕು?','Which film do you want tickets for?','Ee cinemage mooru ticket kodi.','Please give me three tickets for this film.'],
  ['ಎಷ್ಟು ಟಿಕೆಟ್ ಬೇಕು?','How many tickets do you need?','Mooru ticket kodi.','Three tickets, please.'],
  ['ಒಂದು ಟಿಕೆಟಿಗೆ ನೂರು ರೂಪಾಯಿ.','One ticket costs one hundred rupees.','Mooru ticketge ottu mooru nooru rupayi, alva?','It’s three hundred rupees total for three tickets, right?']
];
export function demoTurn(transcript){
  const match=samples.find(row=>row[0]===transcript.trim());
  if(!match)return {heardEnglish:'The ticket demo only translates its three sample lines.',
    sayRoman:'Dayavittu matte heli.',replyMeaning:'Please say that again.'};
  return {heardEnglish:match[1],sayRoman:match[2],replyMeaning:match[3]};
}
