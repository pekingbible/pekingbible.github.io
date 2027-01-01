// 66 卷：[和合本縮寫（信望愛查詢用）, 全名, 章數]
const BOOKS = [
  ["創","創世記",50],["出","出埃及記",40],["利","利未記",27],["民","民數記",36],["申","申命記",34],
  ["書","約書亞記",24],["士","士師記",21],["得","路得記",4],["撒上","撒母耳記上",31],["撒下","撒母耳記下",24],
  ["王上","列王紀上",22],["王下","列王紀下",25],["代上","歷代志上",29],["代下","歷代志下",36],["拉","以斯拉記",10],
  ["尼","尼希米記",13],["斯","以斯帖記",10],["伯","約伯記",42],["詩","詩篇",150],["箴","箴言",31],
  ["傳","傳道書",12],["歌","雅歌",8],["賽","以賽亞書",66],["耶","耶利米書",52],["哀","耶利米哀歌",5],
  ["結","以西結書",48],["但","但以理書",12],["何","何西阿書",14],["珥","約珥書",3],["摩","阿摩司書",9],
  ["俄","俄巴底亞書",1],["拿","約拿書",4],["彌","彌迦書",7],["鴻","那鴻書",3],["哈","哈巴谷書",3],
  ["番","西番雅書",3],["該","哈該書",2],["亞","撒迦利亞書",14],["瑪","瑪拉基書",4],
  ["太","馬太福音",28],["可","馬可福音",16],["路","路加福音",24],["約","約翰福音",21],["徒","使徒行傳",28],
  ["羅","羅馬書",16],["林前","哥林多前書",16],["林後","哥林多後書",13],["加","加拉太書",6],["弗","以弗所書",6],
  ["腓","腓立比書",4],["西","歌羅西書",4],["帖前","帖撒羅尼迦前書",5],["帖後","帖撒羅尼迦後書",3],["提前","提摩太前書",6],
  ["提後","提摩太後書",4],["多","提多書",3],["門","腓利門書",1],["來","希伯來書",13],["雅","雅各書",5],
  ["彼前","彼得前書",5],["彼後","彼得後書",3],["約一","約翰一書",5],["約二","約翰二書",1],["約三","約翰三書",1],
  ["猶","猶大書",1],["啟","啟示錄",22]
];
const OT_COUNT = 39;

// 英文縮寫、英文書名、分類（顏色用）
const BOOK_EN = ["Gen", "Exo", "Lev", "Num", "Deu", "Josh", "Judg", "Ruth", "1Sam", "2Sam", "1Kin", "2Kin", "1Chr", "2Chr", "Ezr", "Neh", "Esth", "Job", "Ps", "Prov", "Eccl", "Song", "Isa", "Jer", "Lam", "Ezek", "Dan", "Hos", "Joel", "Am", "Oba", "Jona", "Mic", "Nah", "Hab", "Zeph", "Hag", "Zech", "Mal", "Mat", "Mar", "Luk", "John", "Acts", "Rom", "1Cor", "2Cor", "Gal", "Eph", "Phil", "Col", "1Ths", "2Ths", "1Tim", "2Tim", "Tit", "Phlm", "Heb", "Jam", "1Pet", "2Pet", "1Jn", "2Jn", "3Jn", "Jud", "Rev"];
const BOOK_EN_NAME = ["Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth", "1 Samuel", "2 Samuel", "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Esther", "Job", "Psalms", "Proverbs", "Ecclesiastes", "Song of Songs", "Isaiah", "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos", "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi", "Matthew", "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Colossians", "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon", "Hebrews", "James", "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude", "Revelation"];
const BOOK_CAT = ["law", "law", "law", "law", "law", "his", "his", "his", "his", "his", "his", "his", "his", "his", "his", "his", "his", "poe", "poe", "poe", "poe", "poe", "maj", "maj", "maj", "maj", "maj", "min", "min", "min", "min", "min", "min", "min", "min", "min", "min", "min", "min", "gos", "gos", "gos", "gos", "act", "pau", "pau", "pau", "pau", "pau", "pau", "pau", "pau", "pau", "pau", "pau", "pau", "pau", "pau", "gen", "gen", "gen", "gen", "gen", "gen", "gen", "rev"];
