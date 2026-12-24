/* ============================================================
   VEYRA - TRADUCTION EN UN SEUL FICHIER - v9
   7 langues : fr, en, es, ht, pt, de, it
   ============================================================ */
(function () {
  "use strict";

  var LANG_KEY = "veyra_lang";
  var LANGS = ["fr", "en", "es", "ht", "pt", "de", "it"];
  var LABELS = { fr:"Français", en:"English", es:"Español", ht:"Kreyòl Ayisyen", pt:"Português", de:"Deutsch", it:"Italiano" };
  var TITLES = { fr:"Choisir la langue", en:"Choose language", es:"Elige tu idioma", ht:"Chwazi lang ou", pt:"Escolha o idioma", de:"Sprache wählen", it:"Scegli la lingua" };
  var CANCEL = { fr:"Annuler", en:"Cancel", es:"Cancelar", ht:"Anile", pt:"Cancelar", de:"Abbrechen", it:"Annulla" };

  /* [anglais, francais, espagnol, kreyol, portugais, allemand, italien] */
  var ROWS = [
    ["Welcome back!","Bon retour !","¡Bienvenido de nuevo!","Byenveni ankò !","Bem-vindo de volta!","Willkommen zurück!","Bentornato!"],
    ["Discover, chat, and create","Découvre, discute et crée","Descubre, chatea y crea","Dekouvri, pale epi kreye","Descubra, converse e crie","Entdecke, chatte und erstelle","Scopri, chatta e crea"],
    ["your perfect AI companion.","ton compagnon IA parfait.","tu compañero de IA perfecto.","konpayon IA pafè ou a.","seu companheiro de IA perfeito.","deinen perfekten KI-Begleiter.","il tuo compagno IA perfetto."],
    ["Search characters...","Rechercher un personnage...","Buscar personajes...","Chèche yon pèsonaj...","Buscar personagens...","Charaktere suchen...","Cerca personaggi..."],
    ["All","Tous","Todos","Tout","Todos","Alle","Tutti"],
    ["Friends","Amis","Amigos","Zanmi","Amigos","Freunde","Amici"],
    ["Fantasy","Fantaisie","Fantasía","Fantazi","Fantasia","Fantasy","Fantasy"],
    ["Featured Characters","Personnages en vedette","Personajes destacados","Pèsonaj an vedèt","Personagens em destaque","Empfohlene Charaktere","Personaggi in evidenza"],
    ["Popular This Week","Populaires cette semaine","Populares esta semana","Popilè semèn sa a","Populares esta semana","Beliebt diese Woche","Popolari questa settimana"],
    ["See all ›","Tout voir ›","Ver todo ›","Wè tout ›","Ver tudo ›","Alle ansehen ›","Vedi tutto ›"],
    ["My Characters","Mes personnages","Mis personajes","Pèsonaj mwen yo","Meus personagens","Meine Charaktere","I miei personaggi"],
    ["My Creations","Mes créations","Mis creaciones","Kreyasyon mwen yo","Minhas criações","Meine Kreationen","Le mie creazioni"],
    ["Create Character","Créer un personnage","Crear personaje","Kreye yon pèsonaj","Criar personagem","Charakter erstellen","Crea personaggio"],
    ["Upload an image","Ajouter une image","Subir una imagen","Mete yon imaj","Enviar uma imagem","Bild hochladen","Carica un'immagine"],
    ["Tap to choose from gallery","Touche pour choisir dans la galerie","Toca para elegir de la galería","Touche pou chwazi nan galri a","Toque para escolher da galeria","Tippen, um aus der Galerie zu wählen","Tocca per scegliere dalla galleria"],
    ["Character Name","Nom du personnage","Nombre del personaje","Non pèsonaj la","Nome do personagem","Name des Charakters","Nome del personaggio"],
    ["Personality","Personnalité","Personalidad","Pèsonalite","Personalidade","Persönlichkeit","Personalità"],
    ["Backstory","Histoire","Historia","Istwa","História","Hintergrundgeschichte","Storia"],
    ["Country","Pays","País","Peyi","País","Land","Paese"],
    ["City","Ville","Ciudad","Vil","Cidade","Stadt","Città"],
    ["Speaking Style","Style de parole","Estilo de hablar","Fason li pale","Estilo de fala","Sprechstil","Stile di conversazione"],
    ["Preview","Aperçu","Vista previa","Apèsi","Pré-visualização","Vorschau","Anteprima"],
    ["Hello!","Salut !","¡Hola!","Alo !","Olá!","Hallo!","Ciao!"],
    ["I'm your new companion!","Je suis ton nouveau compagnon !","¡Soy tu nuevo compañero!","Mwen se nouvo konpayon ou !","Sou seu novo companheiro!","Ich bin dein neuer Begleiter!","Sono il tuo nuovo compagno!"],
    ["Chats","Discussions","Chats","Konvèsasyon","Conversas","Chats","Chat"],
    ["Search chats...","Rechercher une discussion...","Buscar chats...","Chèche yon konvèsasyon...","Buscar conversas...","Chats suchen...","Cerca chat..."],
    ["Recently Chatted","Discussions récentes","Chats recientes","Konvèsasyon resan","Conversas recentes","Zuletzt gechattet","Chat recenti"],
    ["No chats yet","Aucune discussion","Sin chats todavía","Pa gen konvèsasyon ankò","Nenhuma conversa ainda","Noch keine Chats","Nessuna chat"],
    ["Discover Characters","Découvrir les personnages","Descubrir personajes","Dekouvri pèsonaj yo","Descobrir personagens","Charaktere entdecken","Scopri i personaggi"],
    ["Edit Profile","Modifier le profil","Editar perfil","Modifye pwofil la","Editar perfil","Profil bearbeiten","Modifica profilo"],
    ["Settings","Paramètres","Ajustes","Paramèt","Configurações","Einstellungen","Impostazioni"],
    ["Followers","Abonnés","Seguidores","Abòne","Seguidores","Follower","Follower"],
    ["Following","Abonnements","Siguiendo","Abònman","Seguindo","Folge ich","Seguiti"],
    ["Characters","Personnages","Personajes","Pèsonaj","Personagens","Charaktere","Personaggi"],
    ["Liked","Aimés","Me gusta","Mwen renmen","Curtidos","Gefällt mir","Piaciuti"],
    ["Account","Compte","Cuenta","Kont","Conta","Konto","Account"],
    ["Language","Langue","Idioma","Lang","Idioma","Sprache","Lingua"],
    ["Notifications","Notifications","Notificaciones","Notifikasyon","Notificações","Benachrichtigungen","Notifiche"],
    ["Preferences","Préférences","Preferencias","Preferans","Preferências","Einstellungen","Preferenze"],
    ["Appearance","Apparence","Apariencia","Aparans","Aparência","Erscheinungsbild","Aspetto"],
    ["Dark Mode","Mode sombre","Modo oscuro","Mòd nwa","Modo escuro","Dunkelmodus","Modalità scura"],
    ["Privacy","Confidentialité","Privacidad","Konfidansyalite","Privacidade","Datenschutz","Privacy"],
    ["Subscription","Abonnement","Suscripción","Abònman","Assinatura","Abonnement","Abbonamento"],
    ["Support","Support","Soporte","Sipò","Suporte","Support","Supporto"],
    ["Help Center","Centre d'aide","Centro de ayuda","Sant èd","Central de ajuda","Hilfezentrum","Centro assistenza"],
    ["Terms & Privacy","Conditions et confidentialité","Términos y privacidad","Kondisyon ak konfidansyalite","Termos e privacidade","Bedingungen und Datenschutz","Termini e privacy"],
    ["Log Out","Se déconnecter","Cerrar sesión","Dekonekte","Sair","Abmelden","Esci"],
    ["My Profile","Mon profil","Mi perfil","Pwofil mwen","Meu perfil","Mein Profil","Il mio profilo"],
    ["Change photo","Changer la photo","Cambiar foto","Chanje foto a","Alterar foto","Foto ändern","Cambia foto"],
    ["Name","Nom","Nombre","Non","Nome","Name","Nome"],
    ["Your name...","Ton nom...","Tu nombre...","Non ou...","Seu nome...","Dein Name...","Il tuo nome..."],
    ["Gender","Genre","Género","Sèks","Gênero","Geschlecht","Genere"],
    ["Male","Homme","Hombre","Gason","Homem","Mann","Uomo"],
    ["Female","Femme","Mujer","Fanm","Mulher","Frau","Donna"],
    ["Neutral","Neutre","Neutral","Net","Neutro","Neutral","Neutro"],
    ["Age","Âge","Edad","Laj","Idade","Alter","Età"],
    ["Bio","Bio","Bio","Bio","Bio","Bio","Bio"],
    ["Your passions...","Tes passions...","Tus pasiones...","Pasyon ou yo...","Suas paixões...","Deine Leidenschaften...","Le tue passioni..."],
    ["🌍 Timezone detected:","🌍 Fuseau horaire détecté :","🌍 Zona horaria detectada:","🌍 Zòn lè detekte :","🌍 Fuso horário detectado:","🌍 Zeitzone erkannt:","🌍 Fuso orario rilevato:"],
    ["Proactive Messages","Messages proactifs","Mensajes proactivos","Mesaj proaktif","Mensagens proativas","Proaktive Nachrichten","Messaggi proattivi"],
    ["Send messages while I'm away","Envoyer des messages pendant mon absence","Enviar mensajes mientras no estoy","Voye mesaj pandan m pa la","Enviar mensagens enquanto estou fora","Nachrichten senden, während ich weg bin","Invia messaggi mentre sono via"],
    ["Inactivity delay (hours)","Délai d'inactivité (heures)","Retraso de inactividad (horas)","Delè inaktivite (èdtan)","Atraso de inatividade (horas)","Inaktivitätsverzögerung (Stunden)","Ritardo di inattività (ore)"],
    ["Inactivity delay (minutes)","Délai d'inactivité (minutes)","Retraso de inactividad (minutos)","Delè inaktivite (minit)","Atraso de inatividade (minutos)","Inaktivitätsverzögerung (Minuten)","Ritardo di inattività (minuti)"],
    ["Danger Zone","Zone dangereuse","Zona de peligro","Zòn danje","Zona de perigo","Gefahrenzone","Zona pericolosa"],
    ["Reset all data","Réinitialiser toutes les données","Restablecer todos los datos","Efase tout done yo","Redefinir todos os dados","Alle Daten zurücksetzen","Ripristina tutti i dati"],
    ["Reset all data?","Réinitialiser toutes les données ?","¿Restablecer todos los datos?","Efase tout done yo ?","Redefinir todos os dados?","Alle Daten zurücksetzen?","Ripristinare tutti i dati?"],
    ["Erase everything","Tout effacer","Borrar todo","Efase tout bagay","Apagar tudo","Alles löschen","Cancella tutto"],
    ["Save changes","Enregistrer","Guardar cambios","Anrejistre","Salvar alterações","Änderungen speichern","Salva modifiche"],
    ["Profile saved","Profil enregistré","Perfil guardado","Pwofil anrejistre","Perfil salvo","Profil gespeichert","Profilo salvato"],
    ["© 2026 Veyra · All rights reserved.","© 2026 Veyra · Tous droits réservés.","© 2026 Veyra · Todos los derechos reservados.","© 2026 Veyra · Tout dwa rezève.","© 2026 Veyra · Todos os direitos reservados.","© 2026 Veyra · Alle Rechte vorbehalten.","© 2026 Veyra · Tutti i diritti riservati."],
    ["All rights reserved.","Tous droits réservés.","Todos los derechos reservados.","Tout dwa rezève.","Todos os direitos reservados.","Alle Rechte vorbehalten.","Tutti i diritti riservati."],
    ["All rights reserved","Tous droits réservés","Todos los derechos reservados","Tout dwa rezève","Todos os direitos reservados","Alle Rechte vorbehalten","Tutti i diritti riservati"],
    ["Online","En ligne","En línea","An liy","Online","Online","Online"],
    ["Meeting","Rencontre","Conociéndose","Rankont","Conhecendo-se","Kennenlernen","Conoscenza"],
    ["Type a message...","Écris un message...","Escribe un mensaje...","Ekri yon mesaj...","Digite uma mensagem...","Nachricht schreiben...","Scrivi un messaggio..."],
    ["Photo ready","Photo prête à envoyer","Foto lista para enviar","Foto a pare pou voye","Foto pronta para enviar","Foto bereit zum Senden","Foto pronta da inviare"],
    ["Video ready","Vidéo prête à envoyer","Video listo para enviar","Videyo a pare pou voye","Vídeo pronto para enviar","Video bereit zum Senden","Video pronto da inviare"],
    ["Created by","Créé par","Creado por","Kreye pa","Criado por","Erstellt von","Creato da"],
    ["Rating","Note","Calificación","Nòt","Avaliação","Bewertung","Valutazione"],
    ["Likes","J'aime","Me gusta","Renmen","Curtidas","Likes","Mi piace"],
    ["Start Chat","Commencer à discuter","Iniciar chat","Kòmanse pale","Iniciar conversa","Chat starten","Inizia chat"],
    ["Add to Library","Ajouter à la bibliothèque","Añadir a la biblioteca","Mete nan bibliyotèk la","Adicionar à biblioteca","Zur Bibliothek hinzufügen","Aggiungi alla libreria"],
    ["Share","Partager","Compartir","Pataje","Compartilhar","Teilen","Condividi"],
    ["Follow","Suivre","Seguir","Swiv","Seguir","Folgen","Segui"],
    ["All Characters","Tous les personnages","Todos los personajes","Tout pèsonaj yo","Todos os personagens","Alle Charaktere","Tutti i personaggi"],
    ["Options","Options","Opciones","Opsyon","Opções","Optionen","Opzioni"],
    ["Cancel","Annuler","Cancelar","Anile","Cancelar","Abbrechen","Annulla"],
    ["View Profile","Voir le profil","Ver perfil","Wè pwofil la","Ver perfil","Profil ansehen","Vedi profilo"],
    ["Maybe later","Plus tard","Quizás después","Pita","Talvez depois","Vielleicht später","Forse più tardi"],
    ["Home","Accueil","Inicio","Akèy","Início","Start","Home"],
    ["Library","Bibliothèque","Biblioteca","Bibliyotèk","Biblioteca","Bibliothek","Libreria"],
    ["Profile","Profil","Perfil","Pwofil","Perfil","Profil","Profilo"],
    ["Connecting...","Connexion...","Conectando...","Koneksyon...","Conectando...","Verbinden...","Connessione..."],
    ["More","Plus","Más","Plis","Mais","Mehr","Altro"],
    ["Search","Rechercher","Buscar","Chèche","Buscar","Suchen","Cerca"],
    ["Image","Image","Imagen","Imaj","Imagem","Bild","Immagine"],
    ["Video","Vidéo","Video","Videyo","Vídeo","Video","Video"],
    ["Send","Envoyer","Enviar","Voye","Enviar","Senden","Invia"],
    ["Add","Ajouter","Añadir","Ajoute","Adicionar","Hinzufügen","Aggiungi"],
    ["Back","Retour","Volver","Retounen","Voltar","Zurück","Indietro"],
    ["Help","Aide","Ayuda","Èd","Ajuda","Hilfe","Aiuto"],
    ["Frequently Asked Questions","Questions fréquentes","Preguntas frecuentes","Kesyon yo poze souvan","Perguntas frequentes","Häufige Fragen","Domande frequenti"],
    ["How can we help you?","Comment pouvons-nous t'aider ?","¿Cómo podemos ayudarte?","Kijan nou ka ede w ?","Como podemos ajudar?","Wie können wir dir helfen?","Come possiamo aiutarti?"],
    ["Contact Support","Contacter le support","Contactar con soporte","Kontakte sipò a","Falar com o suporte","Support kontaktieren","Contatta il supporto"],
    ["Contact us","Nous contacter","Contáctanos","Kontakte nou","Fale conosco","Kontaktiere uns","Contattaci"],
    ["Send a message","Envoyer un message","Enviar un mensaje","Voye yon mesaj","Enviar uma mensagem","Nachricht senden","Invia un messaggio"],
    ["Send message","Envoyer le message","Enviar mensaje","Voye mesaj la","Enviar mensagem","Nachricht senden","Invia messaggio"],
    ["Message sent","Message envoyé","Mensaje enviado","Mesaj la voye","Mensagem enviada","Nachricht gesendet","Messaggio inviato"],
    ["No connection","Pas de connexion","Sin conexión","Pa gen koneksyon","Sem conexão","Keine Verbindung","Nessuna connessione"],
    ["Email","Email","Correo electrónico","Imèl","E-mail","E-Mail","Email"],
    ["Your email","Ton email","Tu correo electrónico","Imèl ou","Seu e-mail","Deine E-Mail","La tua email"],
    ["Subject","Sujet","Asunto","Sijè","Assunto","Betreff","Oggetto"],
    ["Message","Message","Mensaje","Mesaj","Mensagem","Nachricht","Messaggio"],
    ["Your message","Ton message","Tu mensaje","Mesaj ou","Sua mensagem","Deine Nachricht","Il tuo messaggio"],
    ["Describe your problem...","Décris ton problème...","Describe tu problema...","Dekri pwoblèm ou a...","Descreva seu problema...","Beschreibe dein Problem...","Descrivi il tuo problema..."],
    ["General Support","Support général","Soporte general","Sipò jeneral","Suporte geral","Allgemeiner Support","Supporto generale"],
    ["Bug report","Signaler un bug","Reportar un error","Siyale yon pwoblèm","Relatar um erro","Fehler melden","Segnala un bug"],
    ["Account problem","Problème de compte","Problema con la cuenta","Pwoblèm kont","Problema com a conta","Kontoproblem","Problema con l'account"],
    ["Other","Autre","Otro","Lòt","Outro","Sonstiges","Altro"],
    ["Privacy Policy","Politique de confidentialité","Política de privacidad","Politik konfidansyalite","Política de privacidade","Datenschutzerklärung","Informativa sulla privacy"],
    ["Terms of Use","Conditions d'utilisation","Condiciones de uso","Kondisyon itilizasyon","Termos de uso","Nutzungsbedingungen","Condizioni d'uso"],
    ["Delete my data","Supprimer mes données","Eliminar mis datos","Efase done mwen yo","Excluir meus dados","Meine Daten löschen","Elimina i miei dati"],
    ["Delete my account","Supprimer mon compte","Eliminar mi cuenta","Efase kont mwen an","Excluir minha conta","Mein Konto löschen","Elimina il mio account"],
    ["Last updated","Dernière mise à jour","Última actualización","Dènye mizajou","Última atualização","Letzte Aktualisierung","Ultimo aggiornamento"],
    ["Sign in","Se connecter","Iniciar sesión","Konekte","Entrar","Anmelden","Accedi"],
    ["Welcome to Veyra","Bienvenue sur Veyra","Bienvenido a Veyra","Byenveni sou Veyra","Bem-vindo ao Veyra","Willkommen bei Veyra","Benvenuto su Veyra"],
    ["Continue","Continuer","Continuar","Kontinye","Continuar","Weiter","Continua"],
    ["Loading...","Chargement...","Cargando...","Chajman...","Carregando...","Laden...","Caricamento..."],
    ["Saved","Enregistré","Guardado","Anrejistre","Salvo","Gespeichert","Salvato"],
    ["Error","Erreur","Error","Erè","Erro","Fehler","Errore"],
    ["Try again","Réessayer","Intentar de nuevo","Eseye ankò","Tentar novamente","Erneut versuchen","Riprova"],
    ["Close","Fermer","Cerrar","Fèmen","Fechar","Schließen","Chiudi"],
    ["Yes","Oui","Sí","Wi","Sim","Ja","Sì"],
    ["No","Non","No","Non","Não","Nein","No"],

    /* ===== PAGE SUPPORT ===== */
    ["Reply within 24h","Réponse sous 24 h","Respuesta en 24 h","Repons nan 24 èdtan","Resposta em 24 h","Antwort innerhalb von 24 Std.","Risposta entro 24 ore"],
    ["A question, a bug, an idea? Write to us here. Your message is sent directly, without opening your mail app.","Une question, un bug, une idée ? Écris-nous ici. Ton message part directement, sans ouvrir ton application mail.","¿Una pregunta, un error, una idea? Escríbenos aquí. Tu mensaje se envía directamente, sin abrir tu aplicación de correo.","Yon kesyon, yon pwoblèm, yon lide ? Ekri nou isit la. Mesaj ou a pati dirèkteman, san w pa louvri aplikasyon imèl ou a.","Uma pergunta, um erro, uma ideia? Escreva para nós aqui. Sua mensagem é enviada diretamente, sem abrir seu aplicativo de e-mail.","Eine Frage, ein Fehler, eine Idee? Schreib uns hier. Deine Nachricht wird direkt gesendet, ohne deine Mail-App zu öffnen.","Una domanda, un bug, un'idea? Scrivici qui. Il tuo messaggio viene inviato direttamente, senza aprire la tua app di posta."],
    ["Write to us directly","Écris-nous directement","Escríbenos directamente","Ekri nou dirèkteman","Escreva diretamente para nós","Schreib uns direkt","Scrivici direttamente"],
    ["Copy email","Copier l'email","Copiar el correo","Kopye imèl la","Copiar e-mail","E-Mail kopieren","Copia email"],
    ["Email copied.","Email copié.","Correo copiado.","Imèl la kopye.","E-mail copiado.","E-Mail kopiert.","Email copiata."],
    ["Quick answers, no waiting","Réponses rapides, sans attendre","Respuestas rápidas, sin esperar","Repons rapid, san w pa tann","Respostas rápidas, sem esperar","Schnelle Antworten, ohne Warten","Risposte rapide, senza aspettare"],
    ["Tell us what is not working","Dis-nous ce qui ne marche pas","Dinos qué no funciona","Di nou sa ki pa mache","Diga-nos o que não funciona","Sag uns, was nicht funktioniert","Dicci cosa non funziona"],
    ["Suggest an idea","Proposer une idée","Proponer una idea","Pwopoze yon lide","Sugerir uma ideia","Idee vorschlagen","Proponi un'idea"],
    ["Share your idea for Veyra","Partage ton idée pour Veyra","Comparte tu idea para Veyra","Pataje lide ou pou Veyra","Compartilhe sua ideia para o Veyra","Teile deine Idee für Veyra","Condividi la tua idea per Veyra"],
    ["The most asked questions.","Les réponses les plus demandées.","Las respuestas más solicitadas.","Repons moun mande plis yo.","As respostas mais pedidas.","Die am häufigsten gestellten Fragen.","Le risposte più richieste."],
    ["See all","Tout voir","Ver todo","Wè tout","Ver tudo","Alle ansehen","Vedi tutto"],
    ["How do I recover my account?","Comment récupérer mon compte ?","¿Cómo recupero mi cuenta?","Kijan m ka reprann kont mwen an ?","Como recupero minha conta?","Wie stelle ich mein Konto wieder her?","Come recupero il mio account?"],
    ["Sign in again with the same email on the Sign in page. If the problem continues, write to us here with the subject “Account / Sign in”.","Reconnecte-toi avec le même email dans la page Connexion. Si le problème continue, écris-nous ici avec le sujet « Compte / Connexion ».","Vuelve a iniciar sesión con el mismo correo en la página de inicio de sesión. Si el problema continúa, escríbenos aquí con el asunto «Cuenta / Inicio de sesión».","Rekonekte ak menm imèl la nan paj Koneksyon an. Si pwoblèm nan kontinye, ekri nou isit la ak sijè « Kont / Koneksyon ».","Entre novamente com o mesmo e-mail na página de login. Se o problema continuar, escreva para nós aqui com o assunto «Conta / Login».","Melde dich mit derselben E-Mail auf der Anmeldeseite erneut an. Wenn das Problem bestehen bleibt, schreib uns hier mit dem Betreff „Konto / Anmeldung“.","Accedi di nuovo con la stessa email nella pagina di accesso. Se il problema continua, scrivici qui con l'oggetto «Account / Accesso»."],
    ["Does Veyra work on iPhone and Android?","Veyra marche sur iPhone et Android ?","¿Veyra funciona en iPhone y Android?","Èske Veyra mache sou iPhone ak Android ?","O Veyra funciona no iPhone e no Android?","Funktioniert Veyra auf iPhone und Android?","Veyra funziona su iPhone e Android?"],
    ["Yes. Veyra works on phone, tablet and computer, directly in the browser.","Oui. Veyra fonctionne sur téléphone, tablette et ordinateur, directement dans le navigateur.","Sí. Veyra funciona en teléfono, tableta y computadora, directamente en el navegador.","Wi. Veyra mache sou telefòn, tablèt ak òdinatè, dirèkteman nan navigatè a.","Sim. O Veyra funciona no celular, tablet e computador, diretamente no navegador.","Ja. Veyra funktioniert auf Handy, Tablet und Computer, direkt im Browser.","Sì. Veyra funziona su telefono, tablet e computer, direttamente nel browser."],
    ["How do I delete my data?","Comment supprimer mes données ?","¿Cómo elimino mis datos?","Kijan m ka efase done mwen yo ?","Como excluo meus dados?","Wie lösche ich meine Daten?","Come elimino i miei dati?"],
    ["Choose the subject “Data deletion”, send your request from your sign-in email, and we will process it within 7 days at most. You can also use the","Choisis le sujet « Suppression de données », envoie ta demande depuis ton email de connexion, et nous la traitons sous 7 jours maximum. Tu peux aussi passer par la page","Elige el asunto «Eliminación de datos», envía tu solicitud desde tu correo de inicio de sesión y la procesaremos en un máximo de 7 días. También puedes pasar por la página","Chwazi sijè « Efase done », voye demann ou a depi imèl koneksyon ou a, epi n ap trete l nan 7 jou maksimòm. Ou ka pase tou nan paj","Escolha o assunto «Exclusão de dados», envie sua solicitação do seu e-mail de login e a processaremos em no máximo 7 dias. Você também pode passar pela página","Wähle den Betreff „Datenlöschung“, sende deine Anfrage von deiner Anmelde-E-Mail, und wir bearbeiten sie innerhalb von höchstens 7 Tagen. Du kannst auch über die Seite gehen","Scegli l'oggetto «Eliminazione dei dati», invia la richiesta dalla tua email di accesso e la elaboreremo entro 7 giorni al massimo. Puoi anche passare dalla pagina"],
    ["Your name and email are filled in automatically if you are signed in. We will reply to this address.","Ton nom et ton email sont remplis automatiquement si tu es connecté. Nous te répondrons à cette adresse.","Tu nombre y tu correo se completan automáticamente si has iniciado sesión. Te responderemos a esta dirección.","Non ou ak imèl ou ranpli otomatikman si w konekte. N ap reponn ou nan adrès sa a.","Seu nome e e-mail são preenchidos automaticamente se você estiver conectado. Responderemos para este endereço.","Dein Name und deine E-Mail werden automatisch ausgefüllt, wenn du angemeldet bist. Wir antworten an diese Adresse.","Il tuo nome e la tua email vengono compilati automaticamente se hai effettuato l'accesso. Ti risponderemo a questo indirizzo."],
    ["Your name","Ton nom","Tu nombre","Non ou","Seu nome","Dein Name","Il tuo nome"],
    ["Ex: veyra","Ex : veyra","Ej.: veyra","Egzanp : veyra","Ex.: veyra","Z. B.: veyra","Es.: veyra"],
    ["your@email.com","ton@email.com","tu@correo.com","imel@ou.com","seu@email.com","deine@email.com","tua@email.com"],
    ["Describe your problem or question with as much detail as possible...","Décris ton problème ou ta question avec le plus de détails possible...","Describe tu problema o tu pregunta con el mayor detalle posible...","Dekri pwoblèm ou a oswa kesyon ou a ak plis detay posib...","Descreva seu problema ou sua pergunta com o máximo de detalhes possível...","Beschreibe dein Problem oder deine Frage so ausführlich wie möglich...","Descrivi il tuo problema o la tua domanda con più dettagli possibile..."],
    ["Message sent. We will reply within 24 hours to your email.","Message envoyé. Nous te répondrons sous 24 heures sur ton email.","Mensaje enviado. Te responderemos en 24 horas a tu correo.","Mesaj la voye. N ap reponn ou nan 24 èdtan sou imèl ou a.","Mensagem enviada. Responderemos em 24 horas para o seu e-mail.","Nachricht gesendet. Wir antworten innerhalb von 24 Stunden an deine E-Mail.","Messaggio inviato. Ti risponderemo entro 24 ore alla tua email."],
    ["Private and secure","Privé et sécurisé","Privado y seguro","Prive epi an sekirite","Privado e seguro","Privat und sicher","Privato e sicuro"],
    ["Reply within 24 hours","Réponse sous 24 heures","Respuesta en 24 horas","Repons nan 24 èdtan","Resposta em 24 horas","Antwort innerhalb von 24 Stunden","Risposta entro 24 ore"],
    ["No spam, ever","Aucun spam, jamais","Sin spam, nunca","Pa gen spam, janm","Sem spam, nunca","Kein Spam, niemals","Niente spam, mai"],
    ["Sign in","Connexion","Inicio de sesión","Koneksyon","Entrar","Anmeldung","Accesso"],
    ["Made with care for our community.","Conçu avec soin pour notre communauté.","Hecho con cariño para nuestra comunidad.","Fèt ak swen pou kominote nou an.","Feito com carinho para nossa comunidade.","Mit Sorgfalt für unsere Community gemacht.","Creato con cura per la nostra comunità."],
    ["General question about Veyra","Question générale sur Veyra","Pregunta general sobre Veyra","Kesyon jeneral sou Veyra","Pergunta geral sobre o Veyra","Allgemeine Frage zu Veyra","Domanda generale su Veyra"],
    ["Technical problem","Problème technique","Problema técnico","Pwoblèm teknik","Problema técnico","Technisches Problem","Problema tecnico"],
    ["Bug, error, page not loading","Bug, erreur, page qui ne charge pas","Error, página que no carga","Pwoblèm, erè, paj ki pa chaje","Erro, página que não carrega","Fehler, Seite lädt nicht","Bug, errore, pagina che non si carica"],
    ["Account / Sign in","Compte / Connexion","Cuenta / Inicio de sesión","Kont / Koneksyon","Conta / Login","Konto / Anmeldung","Account / Accesso"],
    ["Email, access, account recovery","Email, accès, récupération de compte","Correo, acceso, recuperación de cuenta","Imèl, aksè, reprann kont","E-mail, acesso, recuperação de conta","E-Mail, Zugang, Kontowiederherstellung","Email, accesso, recupero account"],
    ["Data deletion","Suppression de données","Eliminación de datos","Efase done","Exclusão de dados","Datenlöschung","Eliminazione dei dati"],
    ["Delete your account and your data","Supprimer ton compte et tes données","Eliminar tu cuenta y tus datos","Efase kont ou ak done ou yo","Excluir sua conta e seus dados","Dein Konto und deine Daten löschen","Elimina il tuo account e i tuoi dati"],
    ["Idea, suggestion, other request","Idée, suggestion, autre demande","Idea, sugerencia, otra solicitud","Lide, sijesyon, lòt demann","Ideia, sugestão, outra solicitação","Idee, Vorschlag, andere Anfrage","Idea, suggerimento, altra richiesta"],
    ["Copy is not possible on this device.","Copie impossible sur cet appareil.","No se puede copiar en este dispositivo.","Kopye pa posib sou aparèy sa a.","Não é possível copiar neste dispositivo.","Kopieren ist auf diesem Gerät nicht möglich.","Copia non possibile su questo dispositivo."],
    ["Enter your name to continue.","Entre ton nom pour continuer.","Ingresa tu nombre para continuar.","Mete non ou pou w kontinye.","Digite seu nome para continuar.","Gib deinen Namen ein, um fortzufahren.","Inserisci il tuo nome per continuare."],
    ["Sign in first, or enter a valid email.","Connecte-toi d’abord, ou entre un email valide.","Inicia sesión primero o ingresa un correo válido.","Konekte anvan, oswa mete yon imèl ki valab.","Entre primeiro ou digite um e-mail válido.","Melde dich zuerst an oder gib eine gültige E-Mail ein.","Accedi prima o inserisci un'email valida."],
    ["Write your message before sending.","Écris ton message avant d’envoyer.","Escribe tu mensaje antes de enviar.","Ekri mesaj ou a anvan w voye l.","Escreva sua mensagem antes de enviar.","Schreib deine Nachricht, bevor du sie sendest.","Scrivi il tuo messaggio prima di inviarlo."],
    ["Sending...","Envoi en cours...","Enviando...","Ap voye...","Enviando...","Wird gesendet...","Invio in corso..."],
    ["Sending failed. Try again in a moment.","Envoi impossible. Réessaie dans un instant.","No se pudo enviar. Inténtalo de nuevo en un momento.","Voye pa posib. Eseye ankò talè.","Não foi possível enviar. Tente novamente em instantes.","Senden nicht möglich. Versuch es gleich noch einmal.","Invio non riuscito. Riprova tra poco."],
    ["No connection. Check your internet and try again.","Pas de connexion. Vérifie internet puis réessaie.","Sin conexión. Revisa tu internet e inténtalo de nuevo.","Pa gen koneksyon. Verifye entènèt ou epi eseye ankò.","Sem conexão. Verifique sua internet e tente novamente.","Keine Verbindung. Prüfe dein Internet und versuch es erneut.","Nessuna connessione. Controlla internet e riprova."],

    /* ===== PAGE CONFIDENTIALITE ===== */
    ["Your data, your control","Vos données, votre contrôle","Tus datos, tu control","Done ou yo, kontwòl ou","Seus dados, seu controle","Deine Daten, deine Kontrolle","I tuoi dati, il tuo controllo"],
    ["This page simply explains what data we collect, why, how long we keep it, and how you can have it deleted.","Cette page explique simplement quelles données nous collectons, pourquoi, combien de temps nous les gardons, et comment tu peux les faire supprimer.","Esta página explica de forma sencilla qué datos recopilamos, por qué, cuánto tiempo los guardamos y cómo puedes pedir que se eliminen.","Paj sa a eksplike senpleman ki done nou ranmase, poukisa, konbyen tan nou kenbe yo, epi kijan ou ka fè yo efase.","Esta página explica de forma simples quais dados coletamos, por quê, por quanto tempo os guardamos e como você pode pedir a exclusão.","Diese Seite erklärt einfach, welche Daten wir sammeln, warum, wie lange wir sie aufbewahren und wie du sie löschen lassen kannst.","Questa pagina spiega in modo semplice quali dati raccogliamo, perché, per quanto tempo li conserviamo e come puoi farli eliminare."],
    ["Last updated: December 23, 2026","Dernière mise à jour : 23 décembre 2026","Última actualización: 23 de diciembre de 2026","Dènye mizajou : 23 desanm 2026","Última atualização: 23 de dezembro de 2026","Letzte Aktualisierung: 23. Dezember 2026","Ultimo aggiornamento: 23 dicembre 2026"],
    ["Never sold","Jamais vendues","Nunca vendidos","Pa janm vann","Nunca vendidos","Niemals verkauft","Mai venduti"],
    ["We do not sell your data, to anyone.","Nous ne vendons pas tes données, à personne.","No vendemos tus datos, a nadie.","Nou pa vann done ou yo, bay pèsonn.","Não vendemos seus dados, para ninguém.","Wir verkaufen deine Daten an niemanden.","Non vendiamo i tuoi dati, a nessuno."],
    ["Private conversations","Conversations privées","Conversaciones privadas","Konvèsasyon prive","Conversas privadas","Private Gespräche","Conversazioni private"],
    ["Your chats are not published or shared.","Tes échanges ne sont pas publiés ni partagés.","Tus conversaciones no se publican ni se comparten.","Konvèsasyon ou yo pa pibliye ni pataje.","Suas conversas não são publicadas nem compartilhadas.","Deine Gespräche werden nicht veröffentlicht oder geteilt.","Le tue conversazioni non vengono pubblicate né condivise."],
    ["Deletion on request","Suppression sur demande","Eliminación a petición","Efase sou demann","Exclusão mediante solicitação","Löschung auf Anfrage","Eliminazione su richiesta"],
    ["Request processed within 7 days at most.","Demande traitée sous 7 jours maximum.","Solicitud procesada en un máximo de 7 días.","Demann trete nan 7 jou maksimòm.","Solicitação processada em no máximo 7 dias.","Anfrage innerhalb von höchstens 7 Tagen bearbeitet.","Richiesta elaborata entro 7 giorni al massimo."],
    ["Contents","Sommaire","Índice","Somè","Sumário","Inhalt","Indice"],
    ["What we collect","Ce que nous collectons","Lo que recopilamos","Sa nou ranmase","O que coletamos","Was wir sammeln","Cosa raccogliamo"],
    ["What we do not do","Ce que nous ne faisons pas","Lo que no hacemos","Sa nou pa fè","O que não fazemos","Was wir nicht tun","Cosa non facciamo"],
    ["What your data is used for","À quoi servent tes données","Para qué sirven tus datos","Pou ki sa done ou yo sèvi","Para que servem seus dados","Wofür deine Daten verwendet werden","A cosa servono i tuoi dati"],
    ["Photos and voice messages","Photos et messages vocaux","Fotos y mensajes de voz","Foto ak mesaj vwa","Fotos e mensagens de voz","Fotos und Sprachnachrichten","Foto e messaggi vocali"],
    ["Retention period","Durée de conservation","Periodo de conservación","Dire konsèvasyon","Período de retenção","Aufbewahrungsdauer","Periodo di conservazione"],
    ["Your rights","Tes droits","Tus derechos","Dwa ou yo","Seus direitos","Deine Rechte","I tuoi diritti"],
    ["Delete your data","Supprimer tes données","Eliminar tus datos","Efase done ou yo","Excluir seus dados","Deine Daten löschen","Elimina i tuoi dati"],
    ["Minors","Mineurs","Menores","Minè","Menores","Minderjährige","Minori"],
    ["We only collect the information needed for Veyra to work:","Nous collectons uniquement les informations nécessaires au fonctionnement de Veyra :","Solo recopilamos la información necesaria para que Veyra funcione:","Nou ranmase sèlman enfòmasyon ki nesesè pou Veyra mache :","Coletamos apenas as informações necessárias para o Veyra funcionar:","Wir sammeln nur die Informationen, die für den Betrieb von Veyra nötig sind:","Raccogliamo solo le informazioni necessarie per il funzionamento di Veyra:"],
    ["Your name and email","Ton nom et ton email","Tu nombre y tu correo","Non ou ak imèl ou","Seu nome e e-mail","Dein Name und deine E-Mail","Il tuo nome e la tua email"],
    [", when you sign in, to identify your account and reply to you on Support.",", quand tu te connectes, pour identifier ton compte et te répondre sur le Support.",", cuando inicias sesión, para identificar tu cuenta y responderte en Soporte.",", lè w konekte, pou idantifye kont ou epi reponn ou sou Sipò a.",", quando você entra, para identificar sua conta e responder no Suporte.",", wenn du dich anmeldest, um dein Konto zu identifizieren und dir im Support zu antworten.",", quando accedi, per identificare il tuo account e risponderti sul Supporto."],
    ["Your profile information","Les informations de ton profil","La información de tu perfil","Enfòmasyon pwofil ou a","As informações do seu perfil","Die Informationen deines Profils","Le informazioni del tuo profilo"],
    [" that you choose to give: username, profile photo, city."," que tu choisis de donner : pseudo, photo de profil, ville."," que eliges dar: nombre de usuario, foto de perfil, ciudad."," ou chwazi bay : non itilizatè, foto pwofil, vil."," que você escolhe fornecer: nome de usuário, foto de perfil, cidade."," die du freiwillig angibst: Benutzername, Profilfoto, Stadt."," che scegli di fornire: nome utente, foto profilo, città."],
    ["Your conversations and creations","Tes conversations et tes créations","Tus conversaciones y creaciones","Konvèsasyon ou yo ak kreyasyon ou yo","Suas conversas e criações","Deine Gespräche und Kreationen","Le tue conversazioni e creazioni"],
    [", so the app remembers you and finds your history.",", pour que l'application se souvienne de toi et retrouve ton historique.",", para que la aplicación te recuerde y encuentre tu historial.",", pou aplikasyon an sonje ou epi jwenn istorik ou a.",", para que o aplicativo se lembre de você e encontre seu histórico.",", damit die App sich an dich erinnert und deinen Verlauf findet.",", in modo che l'app si ricordi di te e ritrovi la tua cronologia."],
    ["Your interactions","Tes interactions","Tus interacciones","Entèraksyon ou yo","Suas interações","Deine Interaktionen","Le tue interazioni"],
    [" in the app: likes, follows and ratings."," dans l'application : mentions J'aime, abonnements et notes."," en la aplicación: me gusta, seguimientos y calificaciones."," nan aplikasyon an : renmen, abònman ak nòt."," no aplicativo: curtidas, seguidores e avaliações."," in der App: Likes, Follows und Bewertungen."," nell'app: mi piace, follow e valutazioni."],
    ["A device identifier","Un identifiant d'appareil","Un identificador de dispositivo","Yon idantifyan aparèy","Um identificador de dispositivo","Eine Gerätekennung","Un identificatore del dispositivo"],
    [" generated automatically, to recognize your account on your phone or computer."," généré automatiquement, pour reconnaître ton compte sur ton téléphone ou ton ordinateur."," generado automáticamente, para reconocer tu cuenta en tu teléfono o computadora."," ki kreye otomatikman, pou rekonèt kont ou sou telefòn ou oswa òdinatè ou."," gerado automaticamente, para reconhecer sua conta no seu celular ou computador."," die automatisch erstellt wird, um dein Konto auf deinem Handy oder Computer zu erkennen."," generato automaticamente, per riconoscere il tuo account sul telefono o sul computer."],
    ["We ","Nous ne collectons ","Nunca recopilamos ","Nou pa janm ranmase ","Nunca coletamos ","Wir sammeln niemals ","Non raccogliamo mai "],
    ["never","jamais","","","","",""],
    [" the password of your mailbox, your contacts, or the content of your other apps."," le mot de passe de ta boîte mail, tes contacts, ni le contenu de tes autres applications.","la contraseña de tu correo, tus contactos ni el contenido de tus otras aplicaciones.","modpas bwat imèl ou a, kontak ou yo, ni kontni lòt aplikasyon ou yo.","a senha do seu e-mail, seus contatos nem o conteúdo dos seus outros aplicativos.","das Passwort deines Postfachs, deine Kontakte oder den Inhalt deiner anderen Apps.","la password della tua casella email, i tuoi contatti o il contenuto delle tue altre app."],
    ["We do not sell your personal data.","Nous ne vendons pas tes données personnelles.","No vendemos tus datos personales.","Nou pa vann done pèsonèl ou yo.","Não vendemos seus dados pessoais.","Wir verkaufen deine persönlichen Daten nicht.","Non vendiamo i tuoi dati personali."],
    ["We do not share your private conversations with other users.","Nous ne partageons pas tes conversations privées avec d'autres utilisateurs.","No compartimos tus conversaciones privadas con otros usuarios.","Nou pa pataje konvèsasyon prive ou yo ak lòt itilizatè.","Não compartilhamos suas conversas privadas com outros usuários.","Wir teilen deine privaten Gespräche nicht mit anderen Nutzern.","Non condividiamo le tue conversazioni private con altri utenti."],
    ["We do not use your email to send you advertising.","Nous n'utilisons pas ton email pour t'envoyer de la publicité.","No usamos tu correo para enviarte publicidad.","Nou pa itilize imèl ou pou voye piblisite ba ou.","Não usamos seu e-mail para enviar publicidade.","Wir nutzen deine E-Mail nicht, um dir Werbung zu senden.","Non usiamo la tua email per inviarti pubblicità."],
    ["We do not publish your photos or voice messages.","Nous ne publions pas tes photos ou tes messages vocaux.","No publicamos tus fotos ni tus mensajes de voz.","Nou pa pibliye foto ou yo oswa mesaj vwa ou yo.","Não publicamos suas fotos nem mensagens de voz.","Wir veröffentlichen deine Fotos oder Sprachnachrichten nicht.","Non pubblichiamo le tue foto o i tuoi messaggi vocali."],
    ["Make your account work and find your conversations and creations.","Faire fonctionner ton compte et retrouver tes conversations et créations.","Hacer funcionar tu cuenta y encontrar tus conversaciones y creaciones.","Fè kont ou mache epi jwenn konvèsasyon ou yo ak kreyasyon ou yo.","Fazer sua conta funcionar e encontrar suas conversas e criações.","Dein Konto betreiben und deine Gespräche und Kreationen finden.","Far funzionare il tuo account e ritrovare conversazioni e creazioni."],
    ["Let the artificial intelligence reply to you consistently.","Permettre à l'intelligence artificielle de te répondre de façon cohérente.","Permitir que la inteligencia artificial te responda de forma coherente.","Pèmèt entèlijans atifisyèl la reponn ou yon fason ki konsistan.","Permitir que a inteligência artificial responda de forma coerente.","Der künstlichen Intelligenz ermöglichen, dir stimmig zu antworten.","Permettere all'intelligenza artificiale di risponderti in modo coerente."],
    ["Reply to you when you contact Support.","Te répondre lorsque tu contactes le Support.","Responderte cuando contactas con Soporte.","Reponn ou lè w kontakte Sipò a.","Responder quando você fala com o Suporte.","Dir antworten, wenn du den Support kontaktierst.","Risponderti quando contatti il Supporto."],
    ["Improve the stability and security of the service.","Améliorer la stabilité et la sécurité du service.","Mejorar la estabilidad y la seguridad del servicio.","Amelyore estabilite ak sekirite sèvis la.","Melhorar a estabilidade e a segurança do serviço.","Die Stabilität und Sicherheit des Dienstes verbessern.","Migliorare la stabilità e la sicurezza del servizio."],
    ["Some data is processed by our technical providers, only to host the service and generate the artificial intelligence replies. They are not allowed to use it for anything else.","Certaines données sont traitées par nos prestataires techniques, uniquement pour héberger le service et générer les réponses de l'intelligence artificielle. Ils n'ont pas le droit de les utiliser pour autre chose.","Algunos datos son procesados por nuestros proveedores técnicos, solo para alojar el servicio y generar las respuestas de la inteligencia artificial. No tienen derecho a usarlos para otra cosa.","Gen kèk done founisè teknik nou yo trete, sèlman pou ebèje sèvis la epi kreye repons entèlijans atifisyèl la. Yo pa gen dwa itilize yo pou lòt bagay.","Alguns dados são processados por nossos provedores técnicos, apenas para hospedar o serviço e gerar as respostas da inteligência artificial. Eles não podem usá-los para outra coisa.","Einige Daten werden von unseren technischen Dienstleistern verarbeitet, nur um den Dienst zu hosten und die Antworten der künstlichen Intelligenz zu erzeugen. Sie dürfen sie für nichts anderes verwenden.","Alcuni dati sono trattati dai nostri fornitori tecnici, solo per ospitare il servizio e generare le risposte dell'intelligenza artificiale. Non possono usarli per altro."],
    ["When you send a photo or a voice message, this content is sent to our artificial intelligence to generate a reply. It is not shown publicly and is not visible to other users.","Quand tu envoies une photo ou un message vocal, ce contenu est transmis à notre intelligence artificielle pour générer une réponse. Il n'est pas affiché publiquement et n'est pas visible par les autres utilisateurs.","Cuando envías una foto o un mensaje de voz, ese contenido se transmite a nuestra inteligencia artificial para generar una respuesta. No se muestra públicamente ni es visible para otros usuarios.","Lè w voye yon foto oswa yon mesaj vwa, kontni sa a ale bay entèlijans atifisyèl nou an pou l kreye yon repons. Li pa parèt an piblik epi lòt itilizatè pa wè l.","Quando você envia uma foto ou mensagem de voz, esse conteúdo é transmitido à nossa inteligência artificial para gerar uma resposta. Ele não é exibido publicamente nem visível para outros usuários.","Wenn du ein Foto oder eine Sprachnachricht sendest, wird dieser Inhalt an unsere künstliche Intelligenz übermittelt, um eine Antwort zu erzeugen. Er wird nicht öffentlich gezeigt und ist für andere Nutzer nicht sichtbar.","Quando invii una foto o un messaggio vocale, questo contenuto viene trasmesso alla nostra intelligenza artificiale per generare una risposta. Non viene mostrato pubblicamente e non è visibile agli altri utenti."],
    ["Avoid sending sensitive documents, such as an ID, a password or banking information.","Évite d'envoyer des documents sensibles, comme une pièce d'identité, un mot de passe ou des informations bancaires.","Evita enviar documentos sensibles, como una identificación, una contraseña o información bancaria.","Evite voye dokiman sansib, tankou yon pyès idantite, yon modpas oswa enfòmasyon bank.","Evite enviar documentos sensíveis, como documento de identidade, senha ou informações bancárias.","Vermeide es, sensible Dokumente zu senden, etwa einen Ausweis, ein Passwort oder Bankdaten.","Evita di inviare documenti sensibili, come un documento d'identità, una password o informazioni bancarie."],
    ["Your data is kept as long as your account is active. If you ask for its deletion, it is erased from our active systems within ","Tes données sont conservées tant que ton compte est actif. Si tu demandes leur suppression, elles sont effacées de nos systèmes actifs sous ","Tus datos se conservan mientras tu cuenta esté activa. Si pides su eliminación, se borran de nuestros sistemas activos en un máximo de ","Done ou yo rete toutotan kont ou aktif. Si w mande pou yo efase yo, yo efase nan sistèm aktif nou yo nan ","Seus dados são mantidos enquanto sua conta estiver ativa. Se você pedir a exclusão, eles são apagados dos nossos sistemas ativos em até ","Deine Daten werden aufbewahrt, solange dein Konto aktiv ist. Wenn du ihre Löschung verlangst, werden sie innerhalb von ","I tuoi dati sono conservati finché il tuo account è attivo. Se ne chiedi l'eliminazione, vengono cancellati dai nostri sistemi attivi entro "],
    ["7 days at most","7 jours maximum","7 días como máximo","7 jou maksimòm","7 dias no máximo","höchstens 7 Tagen","7 giorni al massimo"],
    ["Some technical backup copies may remain for a short time before being automatically overwritten.","Certaines copies techniques de sauvegarde peuvent subsister un court moment avant d'être automatiquement écrasées.","Algunas copias técnicas de seguridad pueden permanecer un tiempo corto antes de sobrescribirse automáticamente.","Gen kèk kopi teknik sekirite ki ka rete yon ti tan anvan yo efase otomatikman.","Algumas cópias técnicas de backup podem permanecer por pouco tempo antes de serem sobrescritas automaticamente.","Einige technische Sicherungskopien können kurze Zeit bestehen bleiben, bevor sie automatisch überschrieben werden.","Alcune copie tecniche di backup possono restare per breve tempo prima di essere sovrascritte automaticamente."],
    ["You can ask at any time for:","Tu peux à tout moment demander :","Puedes pedir en cualquier momento:","Ou ka mande nenpòt ki lè :","Você pode pedir a qualquer momento:","Du kannst jederzeit verlangen:","Puoi chiedere in qualsiasi momento:"],
    ["Access to the data we hold about you.","L'accès aux données que nous détenons sur toi.","El acceso a los datos que tenemos sobre ti.","Aksè a done nou gen sou ou yo.","O acesso aos dados que temos sobre você.","Zugang zu den Daten, die wir über dich haben.","L'accesso ai dati che deteniamo su di te."],
    ["Correction of incorrect information.","La correction d'une information incorrecte.","La corrección de una información incorrecta.","Koreksyon yon enfòmasyon ki pa kòrèk.","A correção de uma informação incorreta.","Die Korrektur falscher Informationen.","La correzione di un'informazione errata."],
    ["Deletion of your account and your data.","La suppression de ton compte et de tes données.","La eliminación de tu cuenta y tus datos.","Efase kont ou ak done ou yo.","A exclusão da sua conta e dos seus dados.","Die Löschung deines Kontos und deiner Daten.","L'eliminazione del tuo account e dei tuoi dati."],
    ["Stopping the use of your data.","L'arrêt de l'utilisation de tes données.","Detener el uso de tus datos.","Sispann itilize done ou yo.","Parar de usar seus dados.","Das Ende der Nutzung deiner Daten.","La cessazione dell'uso dei tuoi dati."],
    ["To exercise these rights, write to us from your account email, so we can check it is really you.","Pour exercer ces droits, écris-nous depuis l'email de ton compte, afin que nous puissions vérifier qu'il s'agit bien de toi.","Para ejercer estos derechos, escríbenos desde el correo de tu cuenta, para que podamos verificar que eres tú.","Pou w egzèse dwa sa yo, ekri nou depi imèl kont ou a, pou nou ka verifye se ou menm vre.","Para exercer esses direitos, escreva do e-mail da sua conta, para podermos verificar que é você.","Um diese Rechte auszuüben, schreib uns von deiner Konto-E-Mail, damit wir prüfen können, dass du es bist.","Per esercitare questi diritti, scrivici dall'email del tuo account, così possiamo verificare che sei tu."],
    ["Go to ","Va sur le ","Ve a ","Ale sou ","Vá para o ","Geh zum ","Vai al "],
    [", choose the subject ",", choisis le sujet ",", elige el asunto ",", chwazi sijè ",", escolha o assunto ",", wähle den Betreff ",", scegli l'oggetto "],
    ["“Data deletion”","« Suppression de données »","«Eliminación de datos»","« Efase done »","«Exclusão de dados»","„Datenlöschung“","«Eliminazione dei dati»"],
    [", then send your request. The deletion covers your account, your conversations and your creations.",", puis envoie ta demande. La suppression concerne ton compte, tes conversations et tes créations.",", luego envía tu solicitud. La eliminación abarca tu cuenta, tus conversaciones y tus creaciones.",", apre voye demann ou a. Efase a konsène kont ou, konvèsasyon ou yo ak kreyasyon ou yo.",", depois envie sua solicitação. A exclusão abrange sua conta, suas conversas e suas criações.",", und sende dann deine Anfrage. Die Löschung betrifft dein Konto, deine Gespräche und deine Kreationen.",", poi invia la richiesta. L'eliminazione riguarda il tuo account, le tue conversazioni e le tue creazioni."],
    ["This action is final: once deleted, your data cannot be recovered.","Cette action est définitive : une fois supprimées, tes données ne peuvent pas être récupérées.","Esta acción es definitiva: una vez eliminados, tus datos no se pueden recuperar.","Aksyon sa a definitif : yon fwa yo efase, done ou yo pa ka reprann.","Esta ação é definitiva: depois de excluídos, seus dados não podem ser recuperados.","Diese Aktion ist endgültig: Einmal gelöscht, können deine Daten nicht wiederhergestellt werden.","Questa azione è definitiva: una volta eliminati, i tuoi dati non possono essere recuperati."],
    ["Veyra is for people aged ","Veyra est réservé aux personnes âgées de ","Veyra es para personas de ","Veyra rezève pou moun ki gen ","O Veyra é para pessoas com ","Veyra ist für Personen ab ","Veyra è riservato alle persone di "],
    ["18 and over","18 ans et plus","18 años o más","18 an e plis","18 anos ou mais","18 Jahren","18 anni e oltre"],
    [". If we learn that an account belongs to a minor, we delete it along with its data.",". Si nous apprenons qu'un compte appartient à un mineur, nous le supprimons ainsi que ses données.",". Si sabemos que una cuenta pertenece a un menor, la eliminamos junto con sus datos.",". Si nou aprann yon kont se pou yon minè, nou efase l ansanm ak done l yo.",". Se soubermos que uma conta pertence a um menor, a excluímos junto com seus dados.",". Wenn wir erfahren, dass ein Konto einem Minderjährigen gehört, löschen wir es samt seinen Daten.",". Se veniamo a sapere che un account appartiene a un minore, lo eliminiamo insieme ai suoi dati."],
    ["For any question about this policy or your data, contact us through ","Pour toute question sur cette politique ou sur tes données, contacte-nous via le ","Para cualquier pregunta sobre esta política o tus datos, contáctanos a través de ","Pou nenpòt kesyon sou politik sa a oswa done ou yo, kontakte nou atravè ","Para qualquer dúvida sobre esta política ou seus dados, fale conosco pelo ","Bei Fragen zu dieser Richtlinie oder deinen Daten kontaktiere uns über den ","Per qualsiasi domanda su questa informativa o sui tuoi dati, contattaci tramite il "],
    [" or by email at "," ou par email à "," o por correo a "," oswa pa imèl nan "," ou por e-mail em "," oder per E-Mail an "," o via email a "],
    [". We reply within 24 hours.",". Nous répondons sous 24 heures.",". Respondemos en 24 horas.",". Nou reponn nan 24 èdtan.",". Respondemos em 24 horas.",". Wir antworten innerhalb von 24 Stunden.",". Rispondiamo entro 24 ore."],
    ["If this policy changes, the update date at the top of this page will be changed.","Si cette politique change, la date de mise à jour en haut de cette page sera modifiée.","Si esta política cambia, la fecha de actualización en la parte superior de esta página se modificará.","Si politik sa a chanje, dat mizajou anlè paj sa a ap chanje.","Se esta política mudar, a data de atualização no topo desta página será alterada.","Wenn sich diese Richtlinie ändert, wird das Aktualisierungsdatum oben auf dieser Seite geändert.","Se questa informativa cambia, la data di aggiornamento in cima a questa pagina verrà modificata."],
    ["Send your request from Support by choosing the subject “Data deletion”. Processed within 7 days at most, final action.","Envoie ta demande depuis le Support en choisissant le sujet « Suppression de données ». Traitement sous 7 jours maximum, action définitive.","Envía tu solicitud desde Soporte eligiendo el asunto «Eliminación de datos». Procesada en un máximo de 7 días, acción definitiva.","Voye demann ou a depi Sipò a lè w chwazi sijè « Efase done ». Trete nan 7 jou maksimòm, aksyon definitif.","Envie sua solicitação pelo Suporte escolhendo o assunto «Exclusão de dados». Processada em no máximo 7 dias, ação definitiva.","Sende deine Anfrage über den Support und wähle den Betreff „Datenlöschung“. Bearbeitung innerhalb von höchstens 7 Tagen, endgültige Aktion.","Invia la richiesta dal Supporto scegliendo l'oggetto «Eliminazione dei dati». Elaborata entro 7 giorni al massimo, azione definitiva."],
    ["Request deletion of my data","Demander la suppression de mes données","Solicitar la eliminación de mis datos","Mande pou yo efase done mwen yo","Solicitar a exclusão dos meus dados","Löschung meiner Daten anfordern","Richiedi l'eliminazione dei miei dati"],

    /* ===== PAGE AIDE ===== */
    ["How can we","Comment pouvons-nous","¿Cómo podemos","Kijan nou ka","Como podemos","Wie können wir","Come possiamo"],
    ["help you?","t'aider ?","ayudarte?","ede w ?","ajudar você?","dir helfen?","aiutarti?"],
    ["Search for an answer or choose a category. If you cannot find it, Support replies within 24 hours.","Recherche une réponse ou choisis une catégorie. Si tu ne trouves pas, le Support te répond sous 24 heures.","Busca una respuesta o elige una categoría. Si no la encuentras, Soporte te responde en 24 horas.","Chèche yon repons oswa chwazi yon kategori. Si w pa jwenn li, Sipò a reponn ou nan 24 èdtan.","Busque uma resposta ou escolha uma categoria. Se não encontrar, o Suporte responde em 24 horas.","Suche eine Antwort oder wähle eine Kategorie. Wenn du sie nicht findest, antwortet der Support innerhalb von 24 Stunden.","Cerca una risposta o scegli una categoria. Se non la trovi, il Supporto ti risponde entro 24 ore."],
    ["Search help...","Rechercher dans l'aide...","Buscar en la ayuda...","Chèche nan èd la...","Buscar na ajuda...","In der Hilfe suchen...","Cerca nell'aiuto..."],
    ["Clear","Effacer","Borrar","Efase","Limpar","Löschen","Cancella"],
    ["Getting started","Bien débuter","Primeros pasos","Byen kòmanse","Primeiros passos","Erste Schritte","Per iniziare"],
    ["Creations","Créations","Creaciones","Kreyasyon","Criações","Kreationen","Creazioni"],
    ["Tap a question to show the answer.","Touche une question pour afficher la réponse.","Toca una pregunta para ver la respuesta.","Touche yon kesyon pou wè repons la.","Toque em uma pergunta para ver a resposta.","Tippe auf eine Frage, um die Antwort zu sehen.","Tocca una domanda per vedere la risposta."],
    [" answers"," réponses"," respuestas"," repons"," respostas"," Antworten"," risposte"],
    [" answer"," réponse"," respuesta"," repons"," resposta"," Antwort"," risposta"],
    ["No results","Aucun résultat","Sin resultados","Pa gen rezilta","Nenhum resultado","Keine Ergebnisse","Nessun risultato"],
    ["Try another word, or write directly to Support.","Essaie un autre mot, ou écris directement au Support.","Prueba con otra palabra o escribe directamente a Soporte.","Eseye yon lòt mo, oswa ekri Sipò a dirèkteman.","Tente outra palavra ou escreva diretamente para o Suporte.","Versuch ein anderes Wort oder schreib direkt an den Support.","Prova un'altra parola o scrivi direttamente al Supporto."],
    ["Still need help?","Tu as encore besoin d'aide ?","¿Aún necesitas ayuda?","Ou toujou bezwen èd ?","Ainda precisa de ajuda?","Brauchst du noch Hilfe?","Hai ancora bisogno di aiuto?"],
    ["Our team replies within 24 hours, directly to your sign-in email.","Notre équipe te répond sous 24 heures, directement sur ton email de connexion.","Nuestro equipo te responde en 24 horas, directamente a tu correo de inicio de sesión.","Ekip nou an reponn ou nan 24 èdtan, dirèkteman sou imèl koneksyon ou a.","Nossa equipe responde em 24 horas, diretamente no seu e-mail de login.","Unser Team antwortet innerhalb von 24 Stunden, direkt an deine Anmelde-E-Mail.","Il nostro team ti risponde entro 24 ore, direttamente alla tua email di accesso."],
    ["Contact Support","Contacter le Support","Contactar con Soporte","Kontakte Sipò a","Falar com o Suporte","Support kontaktieren","Contatta il Supporto"],
    ["My account","Mon compte","Mi cuenta","Kont mwen","Minha conta","Mein Konto","Il mio account"],
    ["Sign in and email","Connexion et email","Inicio de sesión y correo","Koneksyon ak imèl","Login e e-mail","Anmeldung und E-Mail","Accesso ed email"],
    ["Something is not working","Quelque chose ne marche pas","Algo no funciona","Gen yon bagay ki pa mache","Algo não está funcionando","Etwas funktioniert nicht","Qualcosa non funziona"],
    ["Your data and its deletion","Tes données et leur suppression","Tus datos y su eliminación","Done ou yo ak efase yo","Seus dados e a exclusão deles","Deine Daten und ihre Löschung","I tuoi dati e la loro eliminazione"],
    ["How do I create my first project?","Comment créer mon premier projet ?","¿Cómo creo mi primer proyecto?","Kijan m kreye premye pwojè mwen an ?","Como crio meu primeiro projeto?","Wie erstelle ich mein erstes Projekt?","Come creo il mio primo progetto?"],
    ["On the home screen, tap the create button, choose a style, describe what you want, then start generating. Veyra takes care of the rest.","Sur l’accueil, touche le bouton de création, choisis un style, décris ce que tu veux, puis lance la génération. Veyra s’occupe du reste.","En el inicio, toca el botón de creación, elige un estilo, describe lo que quieres y luego inicia la generación. Veyra se encarga del resto.","Sou akèy la, touche bouton kreyasyon an, chwazi yon stil, dekri sa w vle, apre lanse jenerasyon an. Veyra okipe rès la.","Na tela inicial, toque no botão de criação, escolha um estilo, descreva o que você quer e inicie a geração. O Veyra cuida do resto.","Tippe auf dem Startbildschirm auf die Schaltfläche zum Erstellen, wähle einen Stil, beschreibe, was du willst, und starte dann die Generierung. Veyra kümmert sich um den Rest.","Nella home, tocca il pulsante di creazione, scegli uno stile, descrivi cosa vuoi, poi avvia la generazione. Veyra si occupa del resto."],
    ["How do I talk to a character?","Comment parler à un personnage ?","¿Cómo hablo con un personaje?","Kijan m pale ak yon pèsonaj ?","Como falo com um personagem?","Wie spreche ich mit einem Charakter?","Come parlo con un personaggio?"],
    ["Choose a character on the home screen, then write your message at the bottom of the screen. Depending on the character, you can also send a photo, a voice message or start a call.","Choisis un personnage sur l’accueil, puis écris ton message en bas de l’écran. Selon le personnage, tu peux aussi envoyer une photo, un message vocal ou lancer un appel.","Elige un personaje en el inicio y luego escribe tu mensaje en la parte inferior de la pantalla. Según el personaje, también puedes enviar una foto, un mensaje de voz o iniciar una llamada.","Chwazi yon pèsonaj sou akèy la, apre ekri mesaj ou a anba ekran an. Selon pèsonaj la, ou ka voye yon foto, yon mesaj vwa oswa lanse yon apèl tou.","Escolha um personagem na tela inicial e escreva sua mensagem na parte inferior da tela. Dependendo do personagem, você também pode enviar uma foto, uma mensagem de voz ou iniciar uma chamada.","Wähle einen Charakter auf dem Startbildschirm und schreib dann deine Nachricht unten auf dem Bildschirm. Je nach Charakter kannst du auch ein Foto oder eine Sprachnachricht senden oder einen Anruf starten.","Scegli un personaggio nella home, poi scrivi il tuo messaggio in fondo allo schermo. A seconda del personaggio, puoi anche inviare una foto, un messaggio vocale o avviare una chiamata."],
    ["How do I sign in or change my email?","Comment me connecter ou changer d’email ?","¿Cómo inicio sesión o cambio mi correo?","Kijan m konekte oswa chanje imèl mwen ?","Como faço login ou altero meu e-mail?","Wie melde ich mich an oder ändere meine E-Mail?","Come accedo o cambio la mia email?"],
    ["Go to the ","Va sur la page ","Ve a la página de ","Ale sou paj ","Vá para a página de ","Geh zur Seite ","Vai alla pagina "],
    [", enter your name and email, then tap Continue. Your email will only be used to receive Support replies.",", entre ton nom et ton email, puis touche Continuer. Ton email servira uniquement à recevoir les réponses du Support.",", ingresa tu nombre y tu correo, luego toca Continuar. Tu correo solo servirá para recibir las respuestas de Soporte.",", mete non ou ak imèl ou, apre touche Kontinye. Imèl ou ap sèvi sèlman pou resevwa repons Sipò a.",", digite seu nome e e-mail, depois toque em Continuar. Seu e-mail servirá apenas para receber as respostas do Suporte.",", gib deinen Namen und deine E-Mail ein und tippe dann auf Weiter. Deine E-Mail wird nur verwendet, um Antworten des Supports zu erhalten.",", inserisci il tuo nome e la tua email, poi tocca Continua. La tua email servirà solo a ricevere le risposte del Supporto."],
    ["I am not receiving notifications, what should I do?","Je ne reçois pas les notifications, que faire ?","No recibo notificaciones, ¿qué hago?","Mwen pa resevwa notifikasyon, kisa pou m fè ?","Não estou recebendo notificações, o que faço?","Ich erhalte keine Benachrichtigungen, was soll ich tun?","Non ricevo le notifiche, cosa devo fare?"],
    ["Open your phone settings, then Apps, Veyra, Notifications, and allow notifications. Also check that Do Not Disturb mode is off.","Ouvre les réglages de ton téléphone, puis Applications, Veyra, Notifications, et autorise les notifications. Vérifie aussi que le mode Ne pas déranger est désactivé.","Abre los ajustes de tu teléfono, luego Aplicaciones, Veyra, Notificaciones, y permite las notificaciones. Verifica también que el modo No molestar esté desactivado.","Louvri paramèt telefòn ou a, apre Aplikasyon, Veyra, Notifikasyon, epi otorize notifikasyon yo. Verifye tou mòd Pa deranje a dezaktive.","Abra as configurações do seu celular, depois Aplicativos, Veyra, Notificações, e permita as notificações. Verifique também se o modo Não perturbe está desativado.","Öffne die Einstellungen deines Handys, dann Apps, Veyra, Benachrichtigungen, und erlaube Benachrichtigungen. Prüfe auch, ob der Modus „Nicht stören“ aus ist.","Apri le impostazioni del telefono, poi App, Veyra, Notifiche, e consenti le notifiche. Controlla anche che la modalità Non disturbare sia disattivata."],
    ["Are my conversations private?","Mes conversations sont-elles privées ?","¿Mis conversaciones son privadas?","Èske konvèsasyon mwen yo prive ?","Minhas conversas são privadas?","Sind meine Gespräche privat?","Le mie conversazioni sono private?"],
    ["Yes. We do not sell your data and we do not share your private conversations. You can request deletion of your data at any time from ","Oui. Nous ne vendons pas tes données et nous ne partageons pas tes conversations privées. Tu peux demander la suppression de tes données à tout moment depuis le ","Sí. No vendemos tus datos y no compartimos tus conversaciones privadas. Puedes pedir la eliminación de tus datos en cualquier momento desde ","Wi. Nou pa vann done ou yo epi nou pa pataje konvèsasyon prive ou yo. Ou ka mande pou yo efase done ou yo nenpòt ki lè depi ","Sim. Não vendemos seus dados e não compartilhamos suas conversas privadas. Você pode pedir a exclusão dos seus dados a qualquer momento pelo ","Ja. Wir verkaufen deine Daten nicht und teilen deine privaten Gespräche nicht. Du kannst die Löschung deiner Daten jederzeit über den ","Sì. Non vendiamo i tuoi dati e non condividiamo le tue conversazioni private. Puoi chiedere l'eliminazione dei tuoi dati in qualsiasi momento dal "],
    ["How do I delete my account and my data?","Comment supprimer mon compte et mes données ?","¿Cómo elimino mi cuenta y mis datos?","Kijan m efase kont mwen ak done mwen yo ?","Como excluo minha conta e meus dados?","Wie lösche ich mein Konto und meine Daten?","Come elimino il mio account e i miei dati?"],
    [", choose the subject “Data deletion” and send your request from your sign-in email. We process it within 7 days at most.",", choisis le sujet « Suppression de données » et envoie ta demande depuis ton email de connexion. Nous la traitons sous 7 jours maximum.",", elige el asunto «Eliminación de datos» y envía tu solicitud desde tu correo de inicio de sesión. La procesamos en un máximo de 7 días.",", chwazi sijè « Efase done » epi voye demann ou a depi imèl koneksyon ou a. Nou trete l nan 7 jou maksimòm.",", escolha o assunto «Exclusão de dados» e envie sua solicitação do seu e-mail de login. Processamos em no máximo 7 dias.",", wähle den Betreff „Datenlöschung“ und sende deine Anfrage von deiner Anmelde-E-Mail. Wir bearbeiten sie innerhalb von höchstens 7 Tagen.",", scegli l'oggetto «Eliminazione dei dati» e invia la richiesta dalla tua email di accesso. La elaboriamo entro 7 giorni al massimo."],
    ["Can I cancel my subscription at any time?","Puis-je annuler mon abonnement à tout moment ?","¿Puedo cancelar mi suscripción en cualquier momento?","Èske m ka anile abònman mwen nenpòt ki lè ?","Posso cancelar minha assinatura a qualquer momento?","Kann ich mein Abonnement jederzeit kündigen?","Posso annullare il mio abbonamento in qualsiasi momento?"],
    ["Yes, cancellation is possible at any time from your account settings. You keep access until the end of the period already paid.","Oui, l’annulation est possible à tout moment depuis les paramètres de ton compte. Tu conserves l’accès jusqu’à la fin de la période déjà payée.","Sí, la cancelación es posible en cualquier momento desde los ajustes de tu cuenta. Conservas el acceso hasta el final del periodo ya pagado.","Wi, ou ka anile nenpòt ki lè depi paramèt kont ou a. Ou kenbe aksè a jiska fen peryòd ou deja peye a.","Sim, o cancelamento é possível a qualquer momento nas configurações da sua conta. Você mantém o acesso até o fim do período já pago.","Ja, eine Kündigung ist jederzeit über deine Kontoeinstellungen möglich. Du behältst den Zugang bis zum Ende des bereits bezahlten Zeitraums.","Sì, l'annullamento è possibile in qualsiasi momento dalle impostazioni del tuo account. Mantieni l'accesso fino alla fine del periodo già pagato."],
    ["What happens after cancellation?","Que se passe-t-il après l’annulation ?","¿Qué pasa después de la cancelación?","Kisa k pase apre anilasyon an ?","O que acontece depois do cancelamento?","Was passiert nach der Kündigung?","Cosa succede dopo l'annullamento?"],
    ["Your account goes back to the free version at the end of the current period. Your creations already saved remain accessible.","Ton compte repasse en version gratuite à la fin de la période en cours. Tes créations déjà enregistrées restent accessibles.","Tu cuenta vuelve a la versión gratuita al final del periodo actual. Tus creaciones ya guardadas siguen accesibles.","Kont ou retounen nan vèsyon gratis la nan fen peryòd aktyèl la. Kreyasyon ou deja anrejistre yo rete aksesib.","Sua conta volta para a versão gratuita no fim do período atual. Suas criações já salvas continuam acessíveis.","Dein Konto wechselt am Ende des laufenden Zeitraums zurück zur kostenlosen Version. Deine bereits gespeicherten Kreationen bleiben zugänglich.","Il tuo account torna alla versione gratuita alla fine del periodo in corso. Le tue creazioni già salvate restano accessibili."],
    ["Where are my creations saved?","Où sont enregistrées mes créations ?","¿Dónde se guardan mis creaciones?","Ki kote kreyasyon mwen yo anrejistre ?","Onde minhas criações são salvas?","Wo werden meine Kreationen gespeichert?","Dove sono salvate le mie creazioni?"],
    ["Your creations are in the Saved tab of your profile. You can reopen, share or download them from that screen.","Tes créations sont dans l’onglet Enregistrés de ton profil. Tu peux les rouvrir, les partager ou les télécharger depuis cet écran.","Tus creaciones están en la pestaña Guardados de tu perfil. Puedes reabrirlas, compartirlas o descargarlas desde esa pantalla.","Kreyasyon ou yo nan onglet Anrejistre pwofil ou a. Ou ka relouvri yo, pataje yo oswa telechaje yo depi ekran sa a.","Suas criações estão na aba Salvos do seu perfil. Você pode reabri-las, compartilhá-las ou baixá-las nessa tela.","Deine Kreationen sind im Tab „Gespeichert“ deines Profils. Du kannst sie von dort erneut öffnen, teilen oder herunterladen.","Le tue creazioni sono nella scheda Salvati del tuo profilo. Puoi riaprirle, condividerle o scaricarle da quella schermata."],
    ["Why is my creation taking time?","Pourquoi ma création prend du temps ?","¿Por qué mi creación tarda?","Poukisa kreyasyon mwen an pran tan ?","Por que minha criação está demorando?","Warum dauert meine Kreation?","Perché la mia creazione richiede tempo?"],
    ["Generation depends on the request and the number of users connected. If it takes more than a few minutes, check your connection and try again. If the problem continues, report it to ","La génération dépend de la demande et du nombre d’utilisateurs connectés. Si elle dépasse quelques minutes, vérifie ta connexion puis réessaie. Si le problème continue, signale-le au ","La generación depende de la solicitud y del número de usuarios conectados. Si supera unos minutos, revisa tu conexión e inténtalo de nuevo. Si el problema continúa, repórtalo a ","Jenerasyon an depann de demann nan ak kantite itilizatè ki konekte. Si l depase kèk minit, verifye koneksyon ou epi eseye ankò. Si pwoblèm nan kontinye, siyale l bay ","A geração depende da solicitação e do número de usuários conectados. Se passar de alguns minutos, verifique sua conexão e tente novamente. Se o problema continuar, relate ao ","Die Generierung hängt von der Anfrage und der Zahl der verbundenen Nutzer ab. Wenn sie mehr als ein paar Minuten dauert, prüfe deine Verbindung und versuch es erneut. Wenn das Problem bestehen bleibt, melde es dem ","La generazione dipende dalla richiesta e dal numero di utenti connessi. Se supera alcuni minuti, controlla la connessione e riprova. Se il problema continua, segnalalo al "],

    /* ===== PAGE CONNEXION ===== */
    ["Welcome","Bienvenue","Bienvenido","Byenveni","Bem-vindo","Willkommen","Benvenuto"],
    ["Enter your email to continue. We will use it to reply to you on Support.","Entre ton email pour continuer. On l'utilisera pour te répondre sur le Support.","Ingresa tu correo para continuar. Lo usaremos para responderte en Soporte.","Mete imèl ou pou w kontinye. N ap itilize l pou reponn ou sou Sipò a.","Digite seu e-mail para continuar. Usaremos ele para responder no Suporte.","Gib deine E-Mail ein, um fortzufahren. Wir nutzen sie, um dir im Support zu antworten.","Inserisci la tua email per continuare. La useremo per risponderti sul Supporto."],
    ["Your email stays private, never shared","Ton email reste privé, jamais partagé","Tu correo permanece privado, nunca se comparte","Imèl ou rete prive, pa janm pataje","Seu e-mail permanece privado, nunca compartilhado","Deine E-Mail bleibt privat und wird nie geteilt","La tua email resta privata, mai condivisa"],
    ["Support reply within 24 hours","Réponse du Support sous 24 heures","Respuesta de Soporte en 24 horas","Repons Sipò a nan 24 èdtan","Resposta do Suporte em 24 horas","Antwort des Supports innerhalb von 24 Stunden","Risposta del Supporto entro 24 ore"],
    ["Works on phone, tablet and computer","Compatible téléphone, tablette et ordinateur","Compatible con teléfono, tableta y computadora","Konpatib ak telefòn, tablèt ak òdinatè","Compatível com celular, tablet e computador","Kompatibel mit Handy, Tablet und Computer","Compatibile con telefono, tablet e computer"],
    ["Connected. Redirecting...","Connecté. Redirection...","Conectado. Redirigiendo...","Konekte. Redireksyon...","Conectado. Redirecionando...","Verbunden. Weiterleitung...","Connesso. Reindirizzamento..."],
    ["We never share your email. It is only used so that ","On ne partage jamais ton email. Il sert juste à ce que ","Nunca compartimos tu correo. Solo sirve para que ","Nou pa janm pataje imèl ou. Li sèvi sèlman pou ","Nunca compartilhamos seu e-mail. Ele serve apenas para que o ","Wir teilen deine E-Mail niemals. Sie dient nur dazu, dass ","Non condividiamo mai la tua email. Serve solo a far sì che "],
    [" can reply to you."," puisse te répondre."," pueda responderte."," ka reponn ou."," possa responder a você."," dir antworten kann."," possa risponderti."],
    ["Signed in as","Connecté en tant que","Conectado como","Konekte kòm","Conectado como","Angemeldet als","Connesso come"],
    ["Go to home","Aller à l'accueil","Ir al inicio","Ale nan akèy la","Ir para o início","Zum Start","Vai alla home"],
    ["Switch account","Changer de compte","Cambiar de cuenta","Chanje kont","Trocar de conta","Konto wechseln","Cambia account"],
    ["Enter a valid email, for example your@email.com.","Entre un email valide, par exemple ton@email.com.","Ingresa un correo válido, por ejemplo tu@correo.com.","Mete yon imèl ki valab, pa egzanp imel@ou.com.","Digite um e-mail válido, por exemplo seu@email.com.","Gib eine gültige E-Mail ein, zum Beispiel deine@email.com.","Inserisci un'email valida, ad esempio tua@email.com."]
  ];

  var INDEX = {};
  ROWS.forEach(function (row) {
    row.forEach(function (text) {
      if (text && !(text in INDEX)) INDEX[text] = row;
      var v = text.replace(/'/g, "’");
      if (v !== text && !(v in INDEX)) INDEX[v] = row;
    });
  });
  var COL = { en:0, fr:1, es:2, ht:3, pt:4, de:5, it:6 };
  var ENTRIES = Object.keys(INDEX).sort(function (a,b){ return b.length - a.length; });

  var current = localStorage.getItem(LANG_KEY);
  if (LANGS.indexOf(current) === -1) {
    var nav = (navigator.language || "fr").slice(0,2);
    current = LANGS.indexOf(nav) !== -1 ? nav : "en";
  }
  var originals = new WeakMap();

  function translateText(text) {
    var trimmed = text.trim();
    if (!trimmed) return text;
    var row = INDEX[trimmed];
    if (row) return text.replace(trimmed, row[COL[current]] || trimmed);
    var out = text;
    for (var i = 0; i < ENTRIES.length; i++) {
      var key = ENTRIES[i];
      if (key.length < 4 || out.indexOf(key) === -1) continue;
      var cible = INDEX[key][COL[current]];
      if (!cible || cible === key) continue;
      out = out.split(key).join(cible);
    }
    return out;
  }

  function processNode(node) {
    if (node.nodeType === 3) {
      var parent = node.parentElement;
      if (!parent || parent.closest("script,style,textarea,#veyra-lang-menu")) return;
      if (!originals.has(node)) originals.set(node, node.nodeValue);
      var next = translateText(originals.get(node));
      if (node.nodeValue !== next) node.nodeValue = next;
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.tagName === "SCRIPT" || node.tagName === "STYLE" || node.id === "veyra-lang-menu") return;
    ["placeholder","aria-label","title"].forEach(function (attr) {
      if (!node.hasAttribute || !node.hasAttribute(attr)) return;
      var store = originals.get(node) || {};
      if (!(attr in store)) store[attr] = node.getAttribute(attr);
      originals.set(node, store);
      var n = translateText(store[attr]);
      if (node.getAttribute(attr) !== n) node.setAttribute(attr, n);
    });
    node.childNodes.forEach(processNode);
  }

  function applyAll() {
    document.documentElement.lang = current;
    if (!applyAll._titre) applyAll._titre = document.title;
    document.title = translateText(applyAll._titre);
    if (document.body) processNode(document.body);
    var value = document.getElementById("settings-lang-value");
    if (value) value.textContent = LABELS[current];
  }

  function setLang(lang) {
    if (LANGS.indexOf(lang) === -1) return;
    current = lang;
    localStorage.setItem(LANG_KEY, lang);
    window.dispatchEvent(new CustomEvent("veyra:lang", { detail:{ lang:lang } }));
    applyAll();
  }

  function closeMenu() {
    var m = document.getElementById("veyra-lang-menu");
    if (m) m.remove();
  }

  function openMenu() {
    closeMenu();
    var overlay = document.createElement("div");
    overlay.id = "veyra-lang-menu";
    overlay.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:flex-end;justify-content:center;background:rgba(5,2,16,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);";
    var options = LANGS.map(function (lang) {
      var sel = lang === current;
      return '<button type="button" data-lang="' + lang + '" style="width:100%;display:flex;align-items:center;gap:13px;padding:15px;margin-bottom:9px;border-radius:16px;cursor:pointer;font-family:inherit;font-size:16px;font-weight:600;text-align:left;color:#fff;' +
        (sel ? "background:linear-gradient(90deg,rgba(236,72,153,.3),rgba(124,58,237,.3));border:1px solid rgba(232,121,249,.6);"
             : "background:rgba(255,255,255,.045);border:1px solid rgba(216,180,254,.22);") + '">' +
        '<span style="flex:1">' + LABELS[lang] + '</span>' +
        '<span style="width:24px;height:24px;flex:none;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;color:#fff;' +
        (sel ? "background:linear-gradient(135deg,#fb7185,#a855f7);border:none;"
             : "background:transparent;border:2px solid rgba(216,180,254,.5);") + '">' + (sel ? "✓" : "") + '</span></button>';
    }).join("");
    overlay.innerHTML =
      '<div style="width:100%;max-width:520px;max-height:88dvh;overflow-y:auto;padding:14px 18px calc(20px + env(safe-area-inset-bottom));border-radius:26px 26px 0 0;background:linear-gradient(180deg,rgba(58,22,102,.98),rgba(24,6,52,.99));border:1px solid rgba(232,121,249,.4);border-bottom:none;box-shadow:0 -24px 60px rgba(0,0,0,.6);font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">' +
      '<div style="width:44px;height:5px;border-radius:999px;background:rgba(216,180,254,.45);margin:0 auto 16px"></div>' +
      '<h3 style="margin:0 0 16px;font-size:19px;font-weight:700;color:#fff">' + TITLES[current] + '</h3>' +
      options +
      '<button type="button" data-lang-cancel style="width:100%;height:52px;margin-top:4px;border-radius:999px;cursor:pointer;background:rgba(255,255,255,.05);border:1px solid rgba(216,180,254,.3);color:#e9d5ff;font-family:inherit;font-size:15.5px;font-weight:600;">' + CANCEL[current] + '</button></div>';
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay || e.target.closest("[data-lang-cancel]")) { closeMenu(); return; }
      var btn = e.target.closest("[data-lang]");
      if (btn) { var lang = btn.getAttribute("data-lang"); closeMenu(); setLang(lang); }
    });
    document.body.appendChild(overlay);
  }

  var scheduled = false;
  var observer = new MutationObserver(function () {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () { scheduled = false; applyAll(); });
  });

  function start() {
    applyAll();
    observer.observe(document.body, { childList:true, subtree:true, characterData:true });
    document.addEventListener("click", function (e) {
      var el = e.target.closest('[data-settings-action="language"],.settings-row,.setting-row,.menu-item,li,button,a');
      if (!el || el.closest("#veyra-lang-menu")) return;
      var texte = (el.textContent || "").trim();
      var mots = ["Language","Langue","Idioma","Lang","Sprache","Lingua"];
      var estLangue = mots.some(function (m) {
        return texte === m || texte.indexOf(m + " ") === 0 || texte.indexOf(m + "\n") === 0;
      });
      if (el.getAttribute("data-settings-action") === "language" || estLangue) {
        e.preventDefault();
        e.stopImmediatePropagation();
        openMenu();
      }
    }, true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  window.VeyraTraduction = { setLang:setLang, getLang:function(){ return current; }, ouvrirMenu:openMenu };
})();