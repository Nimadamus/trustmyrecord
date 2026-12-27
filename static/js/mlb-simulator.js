(function () {
    'use strict';

    var UI_BUILD = 'mlb-simulator-pitching-mgmt-20261023';
    if (typeof console !== 'undefined' && console.info) console.info('MLB Simulator UI build: ' + UI_BUILD);

    var CURRENT_TEAMS = [
        ['current-ari', 'Arizona Diamondbacks', 'ARI', 'NL', 'West', 102, 99, 98, 98, 1.03],
        ['current-atl', 'Atlanta Braves', 'ATL', 'NL', 'East', 108, 103, 104, 101, 1.05],
        ['current-bal', 'Baltimore Orioles', 'BAL', 'AL', 'East', 106, 101, 100, 100, 1.04],
        ['current-bos', 'Boston Red Sox', 'BOS', 'AL', 'East', 101, 97, 96, 97, 1.06],
        ['current-chc', 'Chicago Cubs', 'CHC', 'NL', 'Central', 101, 100, 99, 100, 1.01],
        ['current-cws', 'Chicago White Sox', 'CWS', 'AL', 'Central', 90, 88, 89, 88, 1.08],
        ['current-cin', 'Cincinnati Reds', 'CIN', 'NL', 'Central', 100, 96, 96, 97, 1.07],
        ['current-cle', 'Cleveland Guardians', 'CLE', 'AL', 'Central', 99, 104, 102, 106, 0.96],
        ['current-col', 'Colorado Rockies', 'COL', 'NL', 'West', 94, 87, 87, 89, 1.14],
        ['current-det', 'Detroit Tigers', 'DET', 'AL', 'Central', 99, 102, 103, 100, 0.99],
        ['current-hou', 'Houston Astros', 'HOU', 'AL', 'West', 104, 101, 100, 101, 1.01],
        ['current-kc', 'Kansas City Royals', 'KC', 'AL', 'Central', 100, 103, 103, 100, 0.98],
        ['current-laa', 'Los Angeles Angels', 'LAA', 'AL', 'West', 96, 92, 92, 92, 1.07],
        ['current-lad', 'Los Angeles Dodgers', 'LAD', 'NL', 'West', 114, 107, 106, 105, 1.03],
        ['current-mia', 'Miami Marlins', 'MIA', 'NL', 'East', 89, 90, 91, 90, 1.05],
        ['current-mil', 'Milwaukee Brewers', 'MIL', 'NL', 'Central', 101, 104, 102, 105, 0.97],
        ['current-min', 'Minnesota Twins', 'MIN', 'AL', 'Central', 101, 100, 100, 100, 1.02],
        ['current-nym', 'New York Mets', 'NYM', 'NL', 'East', 103, 100, 99, 101, 1.03],
        ['current-nyy', 'New York Yankees', 'NYY', 'AL', 'East', 109, 104, 103, 104, 1.02],
        ['current-ath', 'Athletics', 'ATH', 'AL', 'West', 94, 91, 91, 91, 1.08],
        ['current-phi', 'Philadelphia Phillies', 'PHI', 'NL', 'East', 107, 105, 106, 102, 1.01],
        ['current-pit', 'Pittsburgh Pirates', 'PIT', 'NL', 'Central', 94, 97, 99, 95, 1.04],
        ['current-sd', 'San Diego Padres', 'SD', 'NL', 'West', 103, 101, 101, 100, 1.02],
        ['current-sf', 'San Francisco Giants', 'SF', 'NL', 'West', 98, 99, 99, 99, 1.00],
        ['current-sea', 'Seattle Mariners', 'SEA', 'AL', 'West', 98, 106, 107, 103, 0.98],
        ['current-stl', 'St. Louis Cardinals', 'STL', 'NL', 'Central', 99, 98, 97, 99, 1.01],
        ['current-tb', 'Tampa Bay Rays', 'TB', 'AL', 'East', 100, 102, 101, 103, 0.98],
        ['current-tex', 'Texas Rangers', 'TEX', 'AL', 'West', 104, 98, 97, 98, 1.06],
        ['current-tor', 'Toronto Blue Jays', 'TOR', 'AL', 'East', 101, 101, 101, 100, 1.00],
        ['current-wsh', 'Washington Nationals', 'WSH', 'NL', 'East', 93, 92, 92, 92, 1.06]
    ];

    var HISTORICAL_TEAMS = [
        ['classic-1927-nyy', '1927 New York Yankees', 'NYY', 1927, 124, 112, 110, 101, 1.08],
        ['classic-1939-nyy', '1939 New York Yankees', 'NYY', 1939, 121, 118, 114, 106, 1.00],
        ['classic-1955-bkn', '1955 Brooklyn Dodgers', 'BKN', 1955, 113, 105, 103, 104, 1.04],
        ['classic-1961-nyy', '1961 New York Yankees', 'NYY', 1961, 118, 109, 107, 104, 1.07],
        ['classic-1969-nym', '1969 New York Mets', 'NYM', 1969, 100, 114, 116, 107, 0.94],
        ['classic-1975-cin', '1975 Cincinnati Reds', 'CIN', 1975, 115, 106, 103, 105, 0.98],
        ['classic-1984-det', '1984 Detroit Tigers', 'DET', 1984, 112, 111, 108, 110, 0.97],
        ['classic-1986-nym', '1986 New York Mets', 'NYM', 1986, 110, 112, 111, 106, 0.97],
        ['classic-1988-lad', '1988 Los Angeles Dodgers', 'LAD', 1988, 99, 112, 113, 108, 0.95],
        ['classic-1995-atl', '1995 Atlanta Braves', 'ATL', 1995, 104, 116, 119, 107, 0.93],
        ['classic-1998-nyy', '1998 New York Yankees', 'NYY', 1998, 113, 113, 110, 111, 0.95],
        ['classic-2001-sea', '2001 Seattle Mariners', 'SEA', 2001, 112, 110, 106, 111, 0.96],
        ['classic-2004-bos', '2004 Boston Red Sox', 'BOS', 2004, 114, 104, 103, 106, 1.04],
        ['classic-2016-chc', '2016 Chicago Cubs', 'CHC', 2016, 108, 114, 113, 108, 0.96],
        ['classic-2017-hou', '2017 Houston Astros', 'HOU', 2017, 116, 108, 107, 106, 1.02],
        ['classic-2019-wsh', '2019 Washington Nationals', 'WSH', 2019, 108, 105, 109, 100, 1.05],
        ['classic-2020-lad', '2020 Los Angeles Dodgers', 'LAD', 2020, 116, 112, 110, 110, 0.98],
        ['classic-2021-atl', '2021 Atlanta Braves', 'ATL', 2021, 106, 103, 104, 104, 1.04],
        ['classic-2022-hou', '2022 Houston Astros', 'HOU', 2022, 109, 114, 113, 112, 0.95],
        ['classic-2023-tex', '2023 Texas Rangers', 'TEX', 2023, 115, 101, 102, 99, 1.08]
    ];

    // EMERGENCY FALLBACK ONLY. Regenerated from the live MLB Stats API active
    // rosters + real 2026 season pitching stats on 2026-12-15. This is shown ONLY
    // when a team's live active-roster feed fails to load; when used, the UI flags
    // it as an emergency profile and the reason is logged (see currentPitchersForTeam).
    // Never treated as authoritative current data: live roster always overrides.
    var CURRENT_PITCHERS = {
        ARI: [['rodriguez', "Eduardo Rodriguez", 117, 2.89], ['kelly', "Merrill Kelly", 92, 4.94], ['pfaadt', "Brandon Pfaadt", 106, 3.77], ['nelson', "Ryne Nelson", 92, 4.95], ['bratt', "Mitch Bratt", 95, 4.7]],
        ATH: [['ginn', "J.T. Ginn", 107, 3.71], ['lopez', "Jacob Lopez", 86, 5.47], ['jump', "Gage Jump", 86, 5.47], ['perkins', "Jack Perkins", 78, 6.1], ['severino', "Luis Severino", 102, 4.16]],
        ATL: [['holmes', "Grant Holmes", 110, 3.44], ['sale', "Chris Sale", 126, 2.16], ['mahle', "Tyler Mahle", 104, 3.99], ['elder', "Bryce Elder", 102, 4.11], ['lopez', "Reynaldo López", 97, 4.54]],
        BAL: [['peralta', "Freddy Peralta", 99, 4.42], ['baz', "Shane Baz", 102, 4.11], ['bradish', "Kyle Bradish", 102, 4.12], ['young', "Brandon Young", 109, 3.56], ['gibson', "Trey Gibson", 78, 6.13]],
        BOS: [['suarez', "Ranger Suarez", 113, 3.22], ['tolle', "Payton Tolle", 115, 3.03], ['bennett', "Jake Bennett", 108, 3.65], ['civale', "Aaron Civale", 101, 4.2], ['bello', "Brayan Bello", 100, 4.33]],
        CHC: [['rogers', "Trevor Rogers", 103, 4.03], ['cabrera', "Edward Cabrera", 80, 5.96], ['assad', "Javier Assad", 108, 3.63], ['brown', "Ben Brown", 129, 1.85], ['yarbrough', "Ryan Yarbrough", 107, 3.69]],
        CIN: [['abbott', "Andrew Abbott", 96, 4.61], ['burns', "Chase Burns", 117, 2.86], ['lowder', "Rhett Lowder", 83, 5.74], ['lodolo', "Nick Lodolo", 92, 4.97], ['williamson', "Brandon Williamson", 88, 5.3]],
        CLE: [['bibee', "Tanner Bibee", 99, 4.36], ['messick', "Parker Messick", 121, 2.56], ['williams', "Gavin Williams", 106, 3.76], ['griffin', "Foster Griffin", 108, 3.6], ['cantillo', "Joey Cantillo", 108, 3.62]],
        COL: [['martin', "Davis Martin", 104, 3.95], ['peterson', "David Peterson", 94, 4.79], ['castillo', "Luis Castillo", 81, 5.85], ['feltner', "Ryan Feltner", 87, 5.4], ['sandoval', "Patrick Sandoval", 90, 5.12]],
        CWS: [['martinez', "Nick Martinez", 114, 3.1], ['kay', "Anthony Kay", 98, 4.44], ['may', "Dustin May", 95, 4.7], ['burke', "Sean Burke", 112, 3.34], ['schultz', "Noah Schultz", 85, 5.57]],
        DET: [['gausman', "Kevin Gausman", 97, 4.51], ['valdez', "Framber Valdez", 103, 4.03], ['montero', "Keider Montero", 110, 3.48], ['melton', "Troy Melton", 118, 2.76], ['anderson', "Drew Anderson", 108, 3.67]],
        HOU: [['lambert', "Peter Lambert", 106, 3.82], ['brown', "Hunter Brown", 113, 3.19], ['burrows', "Mike Burrows", 80, 5.99], ['imai', "Tatsuya Imai", 92, 4.93], ['javier', "Cristian Javier", 90, 5.14]],
        KC: [['wacha', "Michael Wacha", 112, 3.32], ['lugo', "Seth Lugo", 90, 5.17], ['cameron', "Noah Cameron", 102, 4.11], ['miller', "Bryce Miller", 102, 4.17], ['dobnak', "Randy Dobnak", 109, 3.51]],
        LAA: [['detmers', "Reid Detmers", 111, 3.36], ['urena', "Walbert Ureña", 116, 2.97], ['rodriguez', "Grayson Rodriguez", 79, 6.02], ['johnson', "Ryan Johnson", 91, 5.04], ['kikuchi', "Yusei Kikuchi", 93, 4.92]],
        LAD: [['yamamoto', "Yoshinobu Yamamoto", 121, 2.53], ['sasaki', "Roki Sasaki", 98, 4.49], ['wrobleski', "Justin Wrobleski", 108, 3.66], ['sheehan', "Emmet Sheehan", 97, 4.57], ['holmes', "Clay Holmes", 112, 3.29]],
        MIA: [['alcantara', "Sandy Alcantara", 105, 3.87], ['perez', "Eury Pérez", 105, 3.91], ['junk', "Janson Junk", 101, 4.22], ['phillips', "Tyler Phillips", 112, 3.34], ['meyer', "Max Meyer", 119, 2.68]],
        MIL: [['misiorowski', "Jacob Misiorowski", 130, 1.8], ['harrison', "Kyle Harrison", 101, 4.2], ['soroka', "Michael Soroka", 111, 3.41], ['gasser', "Robert Gasser", 105, 3.87], ['drohan', "Shane Drohan", 101, 4.19]],
        MIN: [['bradley', "Taj Bradley", 107, 3.73], ['gray', "Sonny Gray", 119, 2.72], ['ryan', "Joe Ryan", 106, 3.79], ['matthews', "Zebby Matthews", 93, 4.9], ['prielipp', "Connor Prielipp", 93, 4.87]],
        NYM: [['mclean', "Nolan McLean", 114, 3.16], ['skubal', "Tarik Skubal", 119, 2.72], ['scott', "Christian Scott", 105, 3.85], ['manaea', "Sean Manaea", 94, 4.78], ['thornton', "Zac Thornton", 111, 3.42]],
        NYY: [['schlittler', "Cam Schlittler", 128, 1.95], ['warren', "Will Warren", 105, 3.92], ['weathers', "Ryan Weathers", 108, 3.6], ['cole', "Gerrit Cole", 108, 3.61], ['fried', "Max Fried", 118, 2.8]],
        PHI: [['sanchez', "Cristopher Sánchez", 117, 2.91], ['nola', "Aaron Nola", 96, 4.67], ['luzardo', "Jesús Luzardo", 117, 2.86], ['wheeler', "Zack Wheeler", 116, 3], ['painter', "Andrew Painter", 87, 5.4]],
        PIT: [['skenes', "Paul Skenes", 106, 3.82], ['chandler', "Bubba Chandler", 98, 4.5], ['ashcraft', "Braxton Ashcraft", 108, 3.65], ['keller', "Mitch Keller", 88, 5.29], ['jones', "Jared Jones", 107, 3.72]],
        SD: [['king', "Michael King", 113, 3.21], ['vasquez', "Randy Vásquez", 105, 3.9], ['bieber', "Shane Bieber", 99, 4.37], ['peralta', "Wandy Peralta", 108, 3.61], ['rodriguez', "Bradgley Rodriguez", 125, 2.19]],
        SEA: [['gilbert', "Logan Gilbert", 107, 3.73], ['kirby', "George Kirby", 100, 4.33], ['woo', "Bryan Woo", 103, 4.01], ['hancock', "Emerson Hancock", 109, 3.57], ['anderson', "Kade Anderson", 106, 3.79]],
        SF: [['roupp', "Landen Roupp", 103, 4.01], ['webb', "Logan Webb", 100, 4.31], ['houser', "Adrian Houser", 103, 4.02], ['mcdonald', "Trevor McDonald", 90, 5.12], ['tidwell', "Blade Tidwell", 98, 4.45]],
        STL: [['mcgreevy', "Michael McGreevy", 104, 3.95], ['liberatore', "Matthew Liberatore", 89, 5.23], ['leahy', "Kyle Leahy", 108, 3.66], ['pallante', "Andre Pallante", 106, 3.83], ['canning', "Griffin Canning", 83, 5.68]],
        TB: [['rasmussen', "Drew Rasmussen", 120, 2.67], ['springs', "Jeffrey Springs", 78, 6.18], ['mcclanahan', "Shane McClanahan", 111, 3.36], ['jax', "Griffin Jax", 109, 3.53], ['boyd', "Matthew Boyd", 105, 3.91]],
        TEX: [['gore', "MacKenzie Gore", 97, 4.58], ['imanaga', "Shota Imanaga", 106, 3.77], ['degrom', "Jacob deGrom", 101, 4.2], ['rocker', "Kumar Rocker", 99, 4.38], ['eovaldi', "Nathan Eovaldi", 101, 4.2]],
        TOR: [['soriano', "José Soriano", 105, 3.91], ['cease', "Dylan Cease", 123, 2.4], ['yesavage', "Trey Yesavage", 107, 3.69], ['arrighetti', "Spencer Arrighetti", 92, 4.96], ['fisher', "Braydon Fisher", 113, 3.21]],
        WSH: [['cavalli', "Cade Cavalli", 115, 3.02], ['irvin', "Jake Irvin", 86, 5.48], ['early', "Connelly Early", 112, 3.33], ['alvarez', "Andrew Alvarez", 110, 3.43], ['pivetta', "Nick Pivetta", 117, 2.86]]
    };

    var HISTORICAL_PITCHERS = {
        'classic-1927-nyy': [['hoyt', 'Waite Hoyt', 116, 2.63], ['pennock', 'Herb Pennock', 112, 3.00], ['ruether', 'Dutch Ruether', 101, 3.38], ['pipgras', 'George Pipgras', 104, 4.11], ['shocker', 'Urban Shocker', 110, 2.84]],
        'classic-1939-nyy': [['ruffing', 'Red Ruffing', 118, 2.93], ['gomez', 'Lefty Gomez', 110, 3.41], ['russo', 'Marius Russo', 104, 2.41], ['hadley', 'Bump Hadley', 101, 4.26], ['donald', 'Atley Donald', 106, 3.71]],
        'classic-1955-bkn': [['newcombe', 'Don Newcombe', 116, 3.20], ['podres', 'Johnny Podres', 106, 3.95], ['craig', 'Roger Craig', 99, 4.10], ['loes', 'Billy Loes', 101, 3.50], ['labine', 'Clem Labine', 98, 3.24]],
        'classic-1961-nyy': [['ford', 'Whitey Ford', 121, 3.21], ['terry', 'Ralph Terry', 107, 3.15], ['stafford', 'Bill Stafford', 102, 2.68], ['daley', 'Bud Daley', 100, 3.96], ['sheldon', 'Rollie Sheldon', 99, 3.60]],
        'classic-1969-nym': [['seaver', 'Tom Seaver', 124, 2.21], ['koosman', 'Jerry Koosman', 114, 2.28], ['gentry', 'Gary Gentry', 106, 3.43], ['cardwell', 'Don Cardwell', 99, 3.01], ['mcandrew', 'Jim McAndrew', 97, 3.47]],
        'classic-1975-cin': [['nolan', 'Gary Nolan', 108, 3.16], ['gullett', 'Don Gullett', 106, 2.42], ['billingham', 'Jack Billingham', 99, 4.11], ['darcy', 'Pat Darcy', 95, 3.58], ['kirby', 'Clay Kirby', 94, 4.72]],
        'classic-1984-det': [['morris', 'Jack Morris', 113, 3.60], ['petry', 'Dan Petry', 107, 3.24], ['wilcox', 'Milt Wilcox', 101, 4.00], ['berenguer', 'Juan Berenguer', 96, 3.48], ['rozema', 'Dave Rozema', 94, 3.74]],
        'classic-1986-nym': [['gooden', 'Dwight Gooden', 121, 2.84], ['darling', 'Ron Darling', 109, 2.81], ['fernandez', 'Sid Fernandez', 108, 3.52], ['ojeda', 'Bob Ojeda', 110, 2.57], ['aguilera', 'Rick Aguilera', 99, 3.88]],
        'classic-1988-lad': [['hershiser', 'Orel Hershiser', 125, 2.26], ['leary', 'Tim Leary', 105, 2.91], ['belcher', 'Tim Belcher', 103, 2.91], ['welch', 'Bob Welch', 102, 3.64], ['hillegas', 'Shawn Hillegas', 96, 3.82]],
        'classic-1995-atl': [['maddux', 'Greg Maddux', 130, 1.63], ['glavine', 'Tom Glavine', 116, 3.08], ['smoltz', 'John Smoltz', 112, 3.18], ['avery', 'Steve Avery', 104, 4.67], ['mercker', 'Kent Mercker', 101, 4.15]],
        'classic-1998-nyy': [['cone', 'David Cone', 117, 3.55], ['pettitte', 'Andy Pettitte', 111, 4.24], ['wells', 'David Wells', 115, 3.49], ['hernandez', 'Orlando Hernandez', 108, 3.13], ['irabu', 'Hideki Irabu', 100, 4.06]],
        'classic-2001-sea': [['garcia', 'Freddy Garcia', 116, 3.05], ['moyer', 'Jamie Moyer', 109, 3.43], ['sele', 'Aaron Sele', 103, 3.60], ['abbott', 'Paul Abbott', 99, 4.25], ['halama', 'John Halama', 94, 4.73]],
        'classic-2004-bos': [['schilling', 'Curt Schilling', 122, 3.26], ['martinez', 'Pedro Martinez', 118, 3.90], ['wakefield', 'Tim Wakefield', 99, 4.87], ['lowe', 'Derek Lowe', 98, 5.42], ['arroyo', 'Bronson Arroyo', 101, 4.03]],
        'classic-2016-chc': [['arrieta', 'Jake Arrieta', 115, 3.10], ['hendricks', 'Kyle Hendricks', 120, 2.13], ['lester', 'Jon Lester', 116, 2.44], ['lackey', 'John Lackey', 103, 3.35], ['hammel', 'Jason Hammel', 100, 3.83]],
        'classic-2017-hou': [['keuchel', 'Dallas Keuchel', 114, 2.90], ['verlander', 'Justin Verlander', 118, 1.06], ['mccullers', 'Lance McCullers Jr.', 105, 4.25], ['peacock', 'Brad Peacock', 103, 3.00], ['morton', 'Charlie Morton', 106, 3.62]],
        'classic-2019-wsh': [['scherzer', 'Max Scherzer', 122, 2.92], ['strasburg', 'Stephen Strasburg', 118, 3.32], ['corbin', 'Patrick Corbin', 108, 3.25], ['sanchez', 'Anibal Sanchez', 101, 3.85], ['ross', 'Joe Ross', 94, 5.48]],
        'classic-2020-lad': [['kershaw', 'Clayton Kershaw', 118, 2.16], ['buehler', 'Walker Buehler', 113, 3.44], ['urias', 'Julio Urias', 107, 3.27], ['may', 'Dustin May', 104, 2.57], ['gonsolin', 'Tony Gonsolin', 106, 2.31]],
        'classic-2021-atl': [['fried', 'Max Fried', 115, 3.04], ['morton', 'Charlie Morton', 109, 3.34], ['anderson', 'Ian Anderson', 103, 3.58], ['smyly', 'Drew Smyly', 96, 4.48], ['ynoa', 'Huascar Ynoa', 98, 4.05]],
        'classic-2022-hou': [['verlander', 'Justin Verlander', 124, 1.75], ['valdez', 'Framber Valdez', 115, 2.82], ['javier', 'Cristian Javier', 111, 2.54], ['garcia', 'Luis Garcia', 104, 3.72], ['urquidy', 'Jose Urquidy', 101, 3.94]],
        'classic-2023-tex': [['eovaldi', 'Nathan Eovaldi', 111, 3.63], ['montgomery', 'Jordan Montgomery', 110, 2.79], ['gray', 'Jon Gray', 101, 4.12], ['heaney', 'Andrew Heaney', 98, 4.15], ['dunning', 'Dane Dunning', 102, 3.70]]
    };

    function makeCurrent(row) {
        return {
            id: row[0], era: 'current', name: row[1], abbreviation: row[2], league: row[3], division: row[4],
            offense: row[5], runPrevention: row[6], startingPitching: row[7], bullpen: row[8], volatility: row[9]
        };
    }

    function makeHistorical(row) {
        return {
            id: row[0], era: 'historical', name: row[1], abbreviation: row[2], season: row[3], league: 'Classic', division: 'Curated',
            offense: row[4], runPrevention: row[5], startingPitching: row[6], bullpen: row[7], volatility: row[8]
        };
    }

    var LOCAL_TEAMS = {
        current: CURRENT_TEAMS.map(makeCurrent),
        historical: HISTORICAL_TEAMS.map(makeHistorical)
    };

    var ESPN_TEAM_LOGO_SLUGS = {
        ARI: 'ari', ATL: 'atl', BAL: 'bal', BOS: 'bos', CHC: 'chc', CWS: 'chw', CIN: 'cin', CLE: 'cle', COL: 'col', DET: 'det',
        HOU: 'hou', KC: 'kc', LAA: 'laa', LAD: 'lad', MIA: 'mia', MIL: 'mil', MIN: 'min', NYM: 'nym', NYY: 'nyy', ATH: 'oak',
        PHI: 'phi', PIT: 'pit', SD: 'sd', SF: 'sf', SEA: 'sea', STL: 'stl', TB: 'tb', TEX: 'tex', TOR: 'tor', WSH: 'wsh'
    };

    var ESPN_ROSTER_SLUGS = {
        ARI: 'ari', ATL: 'atl', BAL: 'bal', BOS: 'bos', CHC: 'chc', CWS: 'chw', CIN: 'cin', CLE: 'cle', COL: 'col', DET: 'det',
        HOU: 'hou', KC: 'kc', LAA: 'laa', LAD: 'lad', MIA: 'mia', MIL: 'mil', MIN: 'min', NYM: 'nym', NYY: 'nyy', ATH: 'ath',
        PHI: 'phi', PIT: 'pit', SD: 'sd', SF: 'sf', SEA: 'sea', STL: 'stl', TB: 'tb', TEX: 'tex', TOR: 'tor', WSH: 'wsh'
    };

    var MLB_TEAM_IDS = {
        ARI: 109, ATL: 144, BAL: 110, BOS: 111, CHC: 112, CWS: 145, CIN: 113, CLE: 114, COL: 115, DET: 116,
        HOU: 117, KC: 118, LAA: 108, LAD: 119, MIA: 146, MIL: 158, MIN: 142, NYM: 121, NYY: 147, ATH: 133,
        PHI: 143, PIT: 134, SD: 135, SF: 137, SEA: 136, STL: 138, TB: 139, TEX: 140, TOR: 141, WSH: 120
    };

    // Manual name blocklist for verified roster mismatches. MUST stay empty unless
    // a name is re-verified against the live MLB Stats API active roster first:
    // a stale entry here silently breaks the whole team (drops the real lineup to
    // the unordered roster fallback). June 4, 2026: removed { ARI: nolanarenado } —
    // statsapi 109/roster?rosterType=active lists Nolan Arenado | 3B | status A.
    var REPORTED_MISMATCHED_CURRENT_NAMES = {};
    var MIN_CURRENT_ROSTER_BATTERS = 9;
    var MIN_CURRENT_ROSTER_PITCHERS = 5;

    var TEAM_COLORS = {
        ARI: ['#a71930', '#e3d4ad'], ATL: ['#ce1141', '#13274f'], BAL: ['#df4601', '#000000'], BOS: ['#bd3039', '#0c2340'],
        CHC: ['#0e3386', '#cc3433'], CWS: ['#c4ced4', '#27251f'], CIN: ['#c6011f', '#ffffff'], CLE: ['#e31937', '#0c2340'],
        COL: ['#33006f', '#c4ced4'], DET: ['#0c2340', '#fa4616'], HOU: ['#eb6e1f', '#002d62'], KC: ['#004687', '#bd9b60'],
        LAA: ['#ba0021', '#003263'], LAD: ['#005a9c', '#ffffff'], MIA: ['#00a3e0', '#ef3340'], MIL: ['#ffc52f', '#12284b'],
        MIN: ['#002b5c', '#d31145'], NYM: ['#ff5910', '#002d72'], NYY: ['#0c2340', '#c4ced4'], ATH: ['#003831', '#efb21e'],
        PHI: ['#e81828', '#002d72'], PIT: ['#fdb827', '#27251f'], SD: ['#2f241d', '#ffc425'], SF: ['#fd5a1e', '#27251f'],
        SEA: ['#0c2c56', '#005c5c'], STL: ['#c41e3a', '#0c2340'], TB: ['#092c5c', '#8fbce6'], TEX: ['#003278', '#c0111f'],
        TOR: ['#134a8e', '#1d2d5c'], WSH: ['#ab0003', '#14225a'], BKN: ['#003087', '#ffffff']
    };
    var PARK_RUN_FACTORS = {
        COL: 1.13, BOS: 1.05, CIN: 1.05, TEX: 1.04, PHI: 1.03, BAL: 1.02, CHC: 1.02, NYY: 1.02,
        ARI: 1.01, ATL: 1.01, HOU: 1.00, KC: 1.00, LAA: 1.00, LAD: 1.00, MIN: 1.00, TOR: 1.00,
        MIL: 0.99, NYM: 0.99, STL: 0.99, WSH: 0.99, CWS: 0.98, DET: 0.98, MIA: 0.98, SD: 0.98,
        SEA: 0.97, SF: 0.97, TB: 0.97, ATH: 0.96, CLE: 0.96, PIT: 0.96
    };
    // Home-run-specific park factors (separate from overall run factor): some parks
    // (Coors, GABP, Yankee Stadium short porch) inflate HR while suppressing nothing,
    // others (Oracle, T-Mobile, Comerica) turn would-be homers into outs/doubles.
    var PARK_HR_FACTORS = {
        CIN: 1.18, COL: 1.16, NYY: 1.13, BAL: 1.10, CWS: 1.08, PHI: 1.07, MIL: 1.06, LAD: 1.05,
        TEX: 1.05, HOU: 1.04, TOR: 1.04, LAA: 1.04, ARI: 1.03, ATL: 1.02, CHC: 1.01, MIN: 1.00,
        WSH: 1.00, NYM: 0.98, STL: 0.96, TB: 0.96, CLE: 0.96, BOS: 0.94, DET: 0.93, SD: 0.93,
        MIA: 0.92, ATH: 0.92, KC: 0.92, SEA: 0.91, PIT: 0.91, SF: 0.86
    };
    function parkHrFactor(homeTeam) {
        return parkHrFactorsFor(homeTeam).all;
    }

    // SIM_WEATHER_20260726: user-selected HYPOTHETICAL pregame conditions for this
    // one simulated game - distinct from the separate verified-live-ESPN/MLB
    // weather feed used elsewhere in simulate() (context.espnGame.weather /
    // todaysWeatherForTeam / weatherRunAdjustment), which reflects REAL reported
    // conditions when available. This table is a "what if it were raining"
    // control, always labeled as simulated/selected in the UI, never presented as
    // verified. All multipliers are small and bounded (<=30% on any single factor,
    // most far tighter) so no condition can produce an absurd statistical
    // distortion; delayChance is 0 for every condition except the two rain states,
    // matching real MLB (wind/heat/cold do not by themselves stop play).
    var SIM_WEATHER_CONDITIONS = [
        { key: 'clear', label: 'Clear', description: 'Clear skies, no weather impact on play.', hr: 1.00, bb: 1.00, err: 1.00, fatigue: 1.00, delayChance: 0 },
        { key: 'cloudy', label: 'Cloudy', description: 'Overcast, no material effect on play.', hr: 1.00, bb: 1.00, err: 1.00, fatigue: 1.00, delayChance: 0 },
        { key: 'light-rain', label: 'Light Rain', description: 'Intermittent light rain; footing and grip slightly affected, and there is a real chance of a rain delay.', hr: 0.97, bb: 1.03, err: 1.15, fatigue: 1.03, delayChance: 0.05 },
        { key: 'heavy-rain', label: 'Heavy Rain', description: 'Steady heavy rain; carry is down, errors are up, and this game has a meaningful chance of a rain delay (including a possible suspension).', hr: 0.90, bb: 1.07, err: 1.30, fatigue: 1.06, delayChance: 0.32 },
        { key: 'wind', label: 'Windy', description: 'Strong wind; ball carry and fielding conditions are affected.', hr: 1.06, bb: 1.00, err: 1.08, fatigue: 1.00, delayChance: 0 },
        { key: 'heat', label: 'Extreme Heat', description: 'High heat, about 95 degrees; the ball carries more, runs go up and pitcher stamina drops faster.', temp: 95, hr: 1.05, bb: 1.00, err: 1.00, fatigue: 1.09, delayChance: 0 },
        { key: 'cold', label: 'Cold', description: 'Cold, about 45 degrees; the ball carries less, runs go down and grip is affected.', temp: 45, hr: 0.93, bb: 1.04, err: 1.00, fatigue: 1.04, delayChance: 0 }
    ];
    // Home parks with a roof, from MLB's venue fieldInfo.roofType (2026).
    var COVERED_PARKS = { TB: 'fixed dome', ARI: 'retractable roof', AZ: 'retractable roof', HOU: 'retractable roof',
        MIA: 'retractable roof', MIL: 'retractable roof', SEA: 'retractable roof', TEX: 'retractable roof', TOR: 'retractable roof' };
    // WEATHER_RUNS_20261226: temperature and wind now move the runs both clubs are expected to
    // score. They used to change only the mix of outcomes, and the scoring anchor cancelled the
    // carry, so heat scored slightly fewer runs than a clear day and cold slightly more.
    // Fitted on 12,830 open air games, 2018 to 2024, park and season held fixed: +0.378 runs per
    // 10 F (se 0.041) and +0.435 per 10 mph blowing out (se 0.073). On the 4,076 open air games
    // of 2025 and 2026, never used in the fit, real runs moved 0.97 for each run predicted (se
    // 0.16). Rain that was played through showed no measurable change (+0.11, se 0.34), so rain
    // carries none. Each park is compared with its own usual weather: [F, mph blowing out].
    var WX_RUNS_PER_10F = 0.378, WX_RUNS_PER_10MPH_OUT = 0.435;
    var WX_USUAL = { NYM: [69, 2.7], BAL: [73, 1.1], SD: [68, 0.4], ATL: [75, -0.3], KC: [75, 0.6], LAD: [70, 5.4], DET: [70, 0.1],
        CIN: [74, 1.2], PIT: [70, 1.7], LAA: [71, 6.5], NYY: [69, 1.2], SF: [61, 14.3], WSH: [74, 1.1], BOS: [66, 1.9], PHI: [73, 1.4],
        CWS: [68, -0.5], MIN: [69, -0.6], STL: [76, 0.8], COL: [72, -1.6], CLE: [68, -1.3], CHC: [67, -0.9] };
    function wxUsual(home) { return home && home.era !== 'historical' && WX_USUAL[home.abbreviation] || [72, 0]; }
    function wxRuns(home, wx) {
        var usual = wxUsual(home), runs = 0;
        if (wx && Number.isFinite(wx.temp)) runs += (clamp(wx.temp, 30, 110) - usual[0]) / 10 * WX_RUNS_PER_10F;
        if (wx && Number.isFinite(wx.windOut)) runs += (clamp(wx.windOut, -25, 25) - usual[1]) / 10 * WX_RUNS_PER_10MPH_OUT;
        return runs;
    }
    // A temperature, a wind and a rain condition picked one by one in the What-If Lab.
    function wxFromLevers(home, base, wx) {
        var w = Object.assign({}, simWeatherByKey(wx.rain || base.key));
        if (Number.isFinite(wx.temp)) w.temp = wx.temp;
        if (Number.isFinite(wx.windOut)) w.windOut = wx.windOut;
        w.hr = clamp(w.hr * (1 + 0.06 * wxRuns(home, { temp: wx.temp, windOut: wx.windOut })), 0.7, 1.3);
        return w;
    }
    function simWeatherByKey(key) {
        for (var i = 0; i < SIM_WEATHER_CONDITIONS.length; i++) if (SIM_WEATHER_CONDITIONS[i].key === key) return SIM_WEATHER_CONDITIONS[i];
        return SIM_WEATHER_CONDITIONS[0];
    }

    var LIVE_INPUT_SOURCES = [
        ['scheduleFinals', 'MLB schedule/finals', 'Unavailable', 'No verified current schedule or final score match is connected.'],
        ['teamRecords', 'Team records', 'Unavailable', 'No verified team record match is connected.'],
        ['startingPitchers', 'Probable starters', 'Unavailable', 'No probable starter feed is connected.'],
        ['confirmedStarters', 'Confirmed starter status', 'Unavailable', 'No confirmed-starter status feed is connected.'],
        ['ballpark', 'Ballpark', 'Unavailable', 'No verified venue feed is connected.'],
        ['weather', 'Weather', 'Unavailable', 'No verified weather feed is connected.'],
        ['sportsbookOdds', 'Sportsbook odds', 'Unavailable', 'No verified sportsbook source is connected.'],
        ['injuryReport', 'Injury report', 'Unavailable', 'No verified injury report feed is connected.'],
        ['rosterContext', 'Roster context', 'Unavailable', 'No verified player roster feed is connected.'],
        ['recentForm', 'Recent scoring form', 'Unavailable', 'No verified recent final-score feed is connected.'],
        ['bullpenContext', 'Bullpen context', 'Unavailable', 'No verified bullpen availability feed is connected.'],
        ['statcast', 'Statcast expected stats', 'Unavailable', 'No Baseball Savant expected-stats feed is connected.']
    ].map(function (row) { return { key: row[0], label: row[1], status: row[2], detail: row[3], verified: false }; });

    var state = {
        preset: 'current',
        awayPool: 'current',
        homePool: 'current',
        teams: LOCAL_TEAMS,
        dataMode: 'baseline',
        liveInputs: LIVE_INPUT_SOURCES,
        liveContext: {
            status: 'idle',
            loadedAt: null,
            scheduleGames: [],
            boardGames: [],
            espnEvents: [],
            espnSummaries: {},
            teamRosters: {},
            recentEvents: [],
            error: null
        },
        backendProjectionStatus: null,
        liveContextPromise: null,
        simWeatherCondition: 'clear',
        awayTeamId: LOCAL_TEAMS.current[0].id,
        homeTeamId: LOCAL_TEAMS.current[1].id,
        awayPitcherId: '',
        homePitcherId: '',
        awayPitcherTouched: false,
        homePitcherTouched: false,
        simulation: null,
        aggregate: null,
        simulationCount: 1,
        /**
         * MARKET_MODE_20260827 -- what the number on the screen actually is.
         *
         * When a sportsbook board was available this page quietly blended 22% of
         * the posted total into the run environment that anchors every plate
         * appearance. A visitor reading "TMR's simulation" was reading a number
         * that was part sportsbook, with nothing on the page saying so, and any
         * accuracy claim made from it would have been partly a claim about the
         * book. (A second blend, 15% of the no-vig moneyline into the win
         * probability, turned out to be inert -- see
         * DEAD_MONEYLINE_BLEND_20260827.)
         *
         * There are now two modes and the page says which one it is in.
         *
         *   'pure'   -- TMR's model only. Rosters, players, park, weather, game
         *               state. No odds, no totals, no market of any kind.
         *   'market' -- may blend the board, and must show the book and the
         *               timestamp of the snapshot it used.
         *
         * DEFAULT IS 'pure', and the reason is evidence rather than preference:
         * pure is the only mode whose predictive skill has been measured (the
         * holdout tiers in the backend harness never had odds available, so every
         * published figure describes this mode). The blend's value has never been
         * measured, because it needs archived odds carrying the timestamp they
         * were posted at, and no free source provides them. Until that
         * measurement exists, the honest default is the mode we can actually
         * account for -- not the one that might flatter a headline.
         */
        marketMode: 'pure',
        /**
         * SIM_DEPTH_20260827 -- how many games the win probability is sampled
         * from. Null means "decide from the run count", which is what the page
         * did before this was exposed. See the comment at the use site for what
         * the numbers buy.
         */
        wpSamples: null
    };

    function byId(id) { return document.getElementById(id); }
    function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
    function round1(value) { return Math.round(value * 10) / 10; }
    function roundPct(value) { return (value * 100).toFixed(1).replace(/\.0$/, '') + '%'; }
    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function escapeAttr(value) { return escapeHtml(value); }
    function setText(id, value) { var el = byId(id); if (el) el.textContent = value; }
    // Accent-folding (June 4, 2026): names arrive both accented (active roster:
    // "Teoscar Hernández") and plain (lineup feeds) — without NFD folding the same
    // player failed to dedupe and appeared twice on the roster.
    function normalizeName(value) { return String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, ''); }
    function seededHash(value) {
        var str = String(value || '');
        var h = 2166136261;
        for (var i = 0; i < str.length; i += 1) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }
    function seededRandom(seed) {
        var t = seed >>> 0;
        return function () {
            t += 0x6D2B79F5;
            var x = t;
            x = Math.imul(x ^ (x >>> 15), x | 1);
            x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
            return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
        };
    }
    function todayEspnDate() { return new Date().toISOString().slice(0, 10).replace(/-/g, ''); }
    function espnDateOffset(daysBack) {
        var d = new Date();
        d.setDate(d.getDate() - daysBack);
        return d.toISOString().slice(0, 10).replace(/-/g, '');
    }
    function recentEspnDates() {
        var dates = [];
        for (var i = 0; i <= 6; i += 1) dates.push(espnDateOffset(i));
        return dates;
    }
    function apiBaseUrl() {
        if (typeof CONFIG !== 'undefined' && CONFIG && CONFIG.api && CONFIG.api.baseUrl) return CONFIG.api.baseUrl;
        return 'https://api.trustmyrecord.com/api';
    }
    function fetchJson(url, options) {
        if (typeof fetch !== 'function') return Promise.reject(new Error('fetch unavailable'));
        options = options || {};
        // Hard timeout so a hung provider can never leave the tool loading forever;
        // callers already fall back to the LOCAL_TEAMS baseline on rejection.
        var timeoutMs = options.timeoutMs || 12000;
        var controller = (typeof AbortController === 'function') ? new AbortController() : null;
        var timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs) : null;
        var fetchOpts = { headers: { 'Accept': 'application/json' }, cache: options.cache || 'default' };
        if (controller) fetchOpts.signal = controller.signal;
        return fetch(url, fetchOpts).then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.json();
        }).catch(function (err) {
            if (err && err.name === 'AbortError') throw new Error('Request timed out after ' + timeoutMs + 'ms');
            throw err;
        }).then(function (v) { if (timer) clearTimeout(timer); return v; }, function (e) { if (timer) clearTimeout(timer); throw e; });
    }

    function isoDateUtc(d) { return d.toISOString().slice(0, 10); }
    function todayIsoLocal() {
        var d = new Date();
        var y = d.getFullYear();
        var m = String(d.getMonth() + 1).padStart(2, '0');
        var day = String(d.getDate()).padStart(2, '0');
        return y + '-' + m + '-' + day;
    }
    // STATS_SEASON_OFFSEASON_20261031: the calendar year flips on January 1 but the
    // MLB regular season does not open until late March (2027: March 25, statsapi
    // seasons/2027). Every season stat, split, Statcast and standings request is
    // keyed on this year, so from New Year's Day to Opening Day each call asked
    // for a season with no games and every player fell to a league-average
    // default. January through March read the last completed season; April on
    // reads the current one. window.TMR_MLB_STATS_SEASON pins it for tests.
    function seasonYear(now) {
        var pinned = typeof window !== 'undefined' && window.TMR_MLB_STATS_SEASON;
        if (pinned) return String(pinned);
        var d = now || new Date();
        return String(d.getUTCMonth() < 3 ? d.getUTCFullYear() - 1 : d.getUTCFullYear());
    }
    // STATCAST_20260623: Baseball Savant expected-stats leaderboards (xwOBA, xERA).
    // Public CSV with access-control-allow-origin:* so the client can fetch directly.
    // Fetched once per session (whole-league leaderboard, not per-player), fail-open.
    function statcastUrl(type) {
        return 'https://baseballsavant.mlb.com/leaderboard/expected_statistics?type=' + type + '&year=' + seasonYear() + '&position=&team=&filterType=bip&min=q&csv=true';
    }
    function parseCsvRow(line) {
        var out = [], cur = '', q = false;
        for (var i = 0; i < line.length; i++) {
            var c = line[i];
            if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
            else { if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c; }
        }
        out.push(cur);
        return out;
    }
    function parseStatcastCsv(text) {
        var lines = String(text || '').split(/\r?\n/).filter(function (l) { return l.trim(); });
        if (lines.length < 2) return {};
        var head = parseCsvRow(lines[0]).map(function (h) { return h.replace(/^﻿/, '').trim(); });
        var idx = {}; head.forEach(function (h, i) { idx[h] = i; });
        if (idx.player_id == null || idx.est_woba == null) return {};
        var map = {};
        for (var r = 1; r < lines.length; r++) {
            var f = parseCsvRow(lines[r]); var id = f[idx.player_id]; if (!id) continue;
            map[String(id)] = {
                woba: Number(f[idx.woba]), xwoba: Number(f[idx.est_woba]),
                era: idx.era != null ? Number(f[idx.era]) : null, xera: idx.xera != null ? Number(f[idx.xera]) : null
            };
        }
        return map;
    }
    function fetchStatcastExpected() {
        if (state.liveContext.statcast) return Promise.resolve(state.liveContext.statcast);
        function getText(url) { return fetch(url, { cache: 'default' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }); }
        return Promise.allSettled([getText(statcastUrl('batter')), getText(statcastUrl('pitcher'))]).then(function (res) {
            var batter = res[0].status === 'fulfilled' ? parseStatcastCsv(res[0].value) : {};
            var pitcher = res[1].status === 'fulfilled' ? parseStatcastCsv(res[1].value) : {};
            var sc = (Object.keys(batter).length || Object.keys(pitcher).length) ? { batter: batter, pitcher: pitcher, fetchedAt: Date.now() } : null;
            state.liveContext.statcast = sc;
            return sc;
        }).catch(function () { state.liveContext.statcast = null; return null; });
    }
    function cachedStatcast(id, type) {
        var sc = state.liveContext.statcast;
        return sc && sc[type] && sc[type][String(id)] || null;
    }
    // DEFENSE_OAA_20260624: Baseball Savant team Outs Above Average (fielding). CORS-open
    // CSV; whole-league (30 rows) so fetched once/session. OAA is league-centered (sums
    // to ~0) so feeding it as an opponent-run adjustment is calibration-neutral.
    function teamOaaUrl() {
        return 'https://baseballsavant.mlb.com/leaderboard/outs_above_average?type=Fielding_Team&startYear=' + seasonYear() + '&endYear=' + seasonYear() + '&split=no&team=&range=year&min=q&pos=&roles=&viz=hide&csv=true';
    }
    function parseTeamOaaCsv(text) {
        var lines = String(text || '').split(/\r?\n/).filter(function (l) { return l.trim(); });
        if (lines.length < 2) return {};
        var head = parseCsvRow(lines[0]).map(function (h) { return h.replace(/^﻿/, '').trim(); });
        var idx = {}; head.forEach(function (h, i) { idx[h] = i; });
        if (idx.team_id == null || idx.outs_above_average == null) return {};
        var map = {};
        for (var r = 1; r < lines.length; r++) {
            var f = parseCsvRow(lines[r]); var id = f[idx.team_id]; if (!id) continue;
            map[String(id)] = Number(f[idx.outs_above_average]);
        }
        return map;
    }
    function fetchTeamOaa() {
        if (state.liveContext.teamOaa) return Promise.resolve(state.liveContext.teamOaa);
        return fetch(teamOaaUrl(), { cache: 'default' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
            .then(function (text) { var m = parseTeamOaaCsv(text); state.liveContext.teamOaa = Object.keys(m).length ? m : null; return state.liveContext.teamOaa; })
            .catch(function () { state.liveContext.teamOaa = null; return null; });
    }
    function teamOaaFor(team) {
        var m = state.liveContext.teamOaa;
        var id = team && MLB_TEAM_IDS[team.abbreviation];
        return m && id != null && Number.isFinite(m[String(id)]) ? m[String(id)] : null;
    }
    // A team's season OAA converted to a per-game opponent-run adjustment (good defense
    // -> negative -> suppresses opponent runs). ~0.75 run/out over ~75 team-games to date.
    function defenseRunAdjustment(fieldingTeam) {
        var oaa = teamOaaFor(fieldingTeam);
        if (!Number.isFinite(oaa)) return 0;
        return clamp(-oaa * 0.012, -0.30, 0.30);
    }
    function todaysScheduleUrl() {
        return 'https://statsapi.mlb.com/api/v1/schedule?sportId=1&date=' + encodeURIComponent(todayIsoLocal()) +
            '&hydrate=' + encodeURIComponent('probablePitcher,lineups,team,weather,venue,seriesStatus') + '&_=' + encodeURIComponent(UI_BUILD);
    }
    var TODAY_SCHEDULE_TTL_MS = 120000;
    function fetchTodaysSchedule() {
        var cached = state.liveContext.todaySchedule;
        // Short TTL, not a permanent session cache: MLB posts today's lineups during
        // the day, so the schedule must be re-pulled periodically so a pre-game
        // fallback can upgrade to today's confirmed/posted lineup once it appears.
        if (cached && cached.uiBuild === UI_BUILD && (Date.now() - (cached.fetchedAt || 0)) < TODAY_SCHEDULE_TTL_MS) return Promise.resolve(cached);
        return fetchJson(todaysScheduleUrl(), { cache: 'no-store' }).then(function (data) {
            var games = (Array.isArray(data && data.dates) ? data.dates : []).reduce(function (all, day) {
                return all.concat(Array.isArray(day && day.games) ? day.games : []);
            }, []);
            state.liveContext.todaySchedule = { uiBuild: UI_BUILD, fetchedAt: Date.now(), games: games };
            return state.liveContext.todaySchedule;
        }).catch(function () {
            // Keep any previously fetched games on a transient failure; just stamp the
            // time so the next call retries after the TTL instead of wiping to empty.
            state.liveContext.todaySchedule = { uiBuild: UI_BUILD, fetchedAt: Date.now(), games: (cached && cached.games) || [] };
            return state.liveContext.todaySchedule;
        });
    }
    // NEXT_PROBABLE_STARTER_20261101: with no game today the default starter was
    // the first arm of a static list (regenerated 10/12), the same man every
    // time. The club's next scheduled game in the coming week usually already
    // has an announced probable; that real pitcher is now the default.
    var UPCOMING_SCHEDULE_TTL_MS = 1800000;
    function upcomingScheduleUrl() {
        var start = new Date(); start.setDate(start.getDate() + 1);
        var end = new Date(); end.setDate(end.getDate() + 7);
        var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
        return 'https://statsapi.mlb.com/api/v1/schedule?sportId=1&startDate=' + encodeURIComponent(iso(start)) + '&endDate=' + encodeURIComponent(iso(end)) +
            '&hydrate=' + encodeURIComponent('probablePitcher') + '&_=' + encodeURIComponent(UI_BUILD);
    }
    function fetchUpcomingSchedule() {
        var cached = state.liveContext.upcomingSchedule;
        if (cached && cached.uiBuild === UI_BUILD && (Date.now() - (cached.fetchedAt || 0)) < UPCOMING_SCHEDULE_TTL_MS) return Promise.resolve(cached);
        return fetchJson(upcomingScheduleUrl(), { cache: 'no-store' }).then(function (data) {
            var games = (Array.isArray(data && data.dates) ? data.dates : []).reduce(function (all, day) {
                return all.concat((Array.isArray(day && day.games) ? day.games : []).map(function (g) { return { g: g, date: day.date }; }));
            }, []);
            state.liveContext.upcomingSchedule = { uiBuild: UI_BUILD, fetchedAt: Date.now(), games: games };
            return state.liveContext.upcomingSchedule;
        }).catch(function () { return null; });
    }
    function nextProbableStarterForTeam(upcoming, team) {
        var expectedId = team && MLB_TEAM_IDS[team.abbreviation];
        if (!expectedId || !upcoming || !Array.isArray(upcoming.games)) return null;
        for (var i = 0; i < upcoming.games.length; i += 1) {
            var row = upcoming.games[i], g = row && row.g;
            if (!g || !g.teams) continue;
            var side = String(g.teams.away && g.teams.away.team && g.teams.away.team.id) === String(expectedId) ? 'away'
                : (String(g.teams.home && g.teams.home.team && g.teams.home.team.id) === String(expectedId) ? 'home' : null);
            if (!side) continue;
            var pp = g.teams[side].probablePitcher;
            // His club's next game decides it: no announced probable there means none.
            if (!pp || !pp.id) return null;
            return { id: pp.id, name: pp.fullName || ((pp.firstName || '') + ' ' + (pp.lastName || '')).trim(), date: row.date || null };
        }
        return null;
    }
    function todaysGameForTeam(games, team) {
        var expectedId = team && MLB_TEAM_IDS[team.abbreviation];
        if (!expectedId || !Array.isArray(games)) return null;
        for (var i = 0; i < games.length; i += 1) {
            var g = games[i];
            var awayId = g && g.teams && g.teams.away && g.teams.away.team && g.teams.away.team.id;
            var homeId = g && g.teams && g.teams.home && g.teams.home.team && g.teams.home.team.id;
            if (String(awayId) === String(expectedId)) return { game: g, side: 'away' };
            if (String(homeId) === String(expectedId)) return { game: g, side: 'home' };
        }
        return null;
    }
    function todaysLineupForTeam(games, team) {
        var found = todaysGameForTeam(games, team);
        if (!found) return null;
        var key = found.side === 'home' ? 'homePlayers' : 'awayPlayers';
        var raw = found.game.lineups && Array.isArray(found.game.lineups[key]) ? found.game.lineups[key] : [];
        if (raw.length < 9) return null;
        var expectedId = MLB_TEAM_IDS[team.abbreviation];
        var players = raw.slice(0, 9).map(function (p, idx) {
            var name = p.fullName || ((p.firstName || '') + ' ' + (p.lastName || '')).trim();
            var position = p.primaryPosition && (p.primaryPosition.abbreviation || p.primaryPosition.name) || '';
            return {
                name: name,
                position: position,
                battingOrder: (idx + 1) * 100,
                teamId: String(expectedId || ''),
                mlbId: p.id || null
            };
        });
        var gameState = found.game.status && (found.game.status.abstractGameState || found.game.status.detailedState) || '';
        var isLiveOrFinal = /live|final|in progress/i.test(gameState);
        return {
            teamId: String(expectedId || ''),
            players: players,
            confirmed: isLiveOrFinal,
            lineupStatus: isLiveOrFinal ? 'confirmed' : 'posted',
            source: isLiveOrFinal ? "Today's confirmed MLB lineup" : "Today's posted MLB lineup (pregame)",
            gamePk: found.game.gamePk || null,
            sourceGamePk: found.game.gamePk || null,
            sourceGameDate: todayIsoLocal(),
            fetchedAt: Date.now(),
            substitutesRejected: []
        };
    }
    function todaysProbableStarterForTeam(games, team) {
        var found = todaysGameForTeam(games, team);
        if (!found) return null;
        var pp = found.game.teams && found.game.teams[found.side] && found.game.teams[found.side].probablePitcher;
        if (!pp || !pp.id) return null;
        return { id: pp.id, name: pp.fullName || ((pp.firstName || '') + ' ' + (pp.lastName || '')).trim(), side: found.side };
    }
    function todaysWeatherForTeam(games, team) {
        var found = todaysGameForTeam(games, team);
        if (!found) return null;
        var w = found.game.weather;
        if (!w || (!w.temp && !w.condition && !w.wind)) return null;
        var temp = Number(String(w.temp || '').replace(/[^\d.\-]/g, ''));
        var gust = null;
        var windStr = String(w.wind || '');
        var gustMatch = windStr.match(/(\d+)\s*mph/i);
        if (gustMatch) gust = Number(gustMatch[1]);
        return {
            temperature: Number.isFinite(temp) ? temp : null,
            display: w.condition || '',
            wind: w.wind || '',
            gust: Number.isFinite(gust) ? gust : null,
            precipitation: /rain|shower|storm/i.test(String(w.condition || '')) ? 1 : 0,
            source: 'MLB schedule weather'
        };
    }
    function todaysVenueForTeam(games, team) {
        var found = todaysGameForTeam(games, team);
        if (!found) return null;
        var v = found.game.venue;
        if (!v || !v.name) return null;
        return { id: v.id || null, name: v.name, source: 'MLB schedule venue' };
    }
    function todaysRecordForTeam(games, team) {
        var found = todaysGameForTeam(games, team);
        if (!found) return null;
        // POSTSEASON_MODE_20261001: on a postseason game statsapi's leagueRecord is
        // the series record (a 2-0 lead reads as 1.000), verified 2026-10-01 on
        // the Wild Card schedule. Feeding that in as a season record moved team
        // strength by up to 3.5 points. Regular season games are unaffected.
        if (isPostseasonGameType(found.game && found.game.gameType)) return null;
        var side = found.side;
        var rec = found.game.teams && found.game.teams[side] && found.game.teams[side].leagueRecord;
        if (!rec || !Number.isFinite(Number(rec.wins))) return null;
        var wins = Number(rec.wins || 0);
        var losses = Number(rec.losses || 0);
        var total = wins + losses;
        return {
            wins: wins,
            losses: losses,
            pct: total ? wins / total : 0,
            summary: wins + '-' + losses,
            source: 'MLB schedule team record'
        };
    }
    function teamLiveOpsFactor(team, opposingHand) {
        if (!team || team.era !== 'current') return null;
        var roster = state.liveContext.teamRosters && state.liveContext.teamRosters[team.abbreviation];
        if (!roster || !Array.isArray(roster.players)) return null;
        var topHitters = roster.players.slice(0, 9).filter(function (p) { return p && p.mlbId; });
        if (topHitters.length < 6) return null;
        var splitCount = 0;
        var stats = topHitters.map(function (p) {
            var split = opposingHand ? cachedPlayerSplitVs(p.mlbId, 'hitting', opposingHand) : null;
            var base = null;
            if (split && Number(split.ops) > 0 && Number(split.plateAppearances) >= 25) { splitCount += 1; base = split; }
            if (!base) { var season = cachedPlayerStat(p.mlbId, 'hitting'); if (season && Number(season.ops) > 0 && Number(season.plateAppearances) >= 30) base = season; }
            if (state.liveContext.priorStats) { // MARCEL_PRIOR_20261101
                var cur = base || cachedPlayerStat(p.mlbId, 'hitting');
                var pa = cur ? Number(cur.plateAppearances || 0) : 0; var o = cur ? Number(cur.ops) : 0;
                if (!Number.isFinite(o)) { o = 0; pa = 0; }
                return { ops: (pa * o + MARCEL_HITTER_PA * marcelPriorOps(p.mlbId)) / (pa + MARCEL_HITTER_PA), mlbId: p.mlbId };
            }
            return base ? { ops: Number(base.ops), mlbId: p.mlbId } : null;
        }).filter(Boolean);
        if (stats.length < 6) return null;
        // STATCAST_PROJECTION_20260624 (Phase 6c): regress each hitter's OPS toward his
        // Statcast expected production via the xwOBA/wOBA luck ratio (0.55 results /
        // 0.45 expected, mirroring the pitcher xERA blend). Population-centered so it
        // shifts matchups toward true talent without moving league-average offense.
        var statcastAdj = 0;
        var adjOps = stats.map(function (s) {
            var sc = cachedStatcast(s.mlbId, 'batter');
            if (sc && Number.isFinite(sc.woba) && sc.woba > 0 && Number.isFinite(sc.xwoba)) {
                statcastAdj += 1;
                var luck = clamp(sc.xwoba / sc.woba, 0.90, 1.10);
                return s.ops * (0.55 + 0.45 * luck);
            }
            return s.ops;
        });
        var meanOps = adjOps.reduce(function (sum, v) { return sum + v; }, 0) / adjOps.length;
        return {
            meanOps: meanOps,
            sampleSize: stats.length,
            splitCount: splitCount,
            statcastAdj: statcastAdj,
            vsHand: opposingHand || null,
            factor: clamp(1 + (meanOps - 0.720) * 0.55, 0.85, 1.15)
        };
    }
    // TEAM_TRUE_TALENT_20260629: real season run differential is the single best
    // calibrated team-quality signal. Fetch the league standings once (RS/RA/GP for all
    // 30), then blend each matchup's log5 Pythagorean expectation into the win % as a
    // true-talent prior. One call, cached league-wide, so any matchup can read it.
    function fetchLeagueSeasonStrength() {
        if (state.liveContext.teamSeasonLoaded) return Promise.resolve(state.liveContext.teamSeason || null);
        var url = 'https://statsapi.mlb.com/api/v1/standings?leagueId=103,104&season=' + seasonYear() + '&standingsTypes=regularSeason&_=' + encodeURIComponent(UI_BUILD);
        return fetchJson(url, { cache: 'default' }).then(function (data) {
            var id2abbr = {}; Object.keys(MLB_TEAM_IDS).forEach(function (a) { id2abbr[MLB_TEAM_IDS[a]] = a; });
            var map = {};
            (data && data.records || []).forEach(function (rec) {
                (rec.teamRecords || []).forEach(function (t) {
                    var ab = id2abbr[t.team && t.team.id]; if (!ab) return;
                    var rs = Number(t.runsScored), ra = Number(t.runsAllowed), gp = Number(t.gamesPlayed);
                    if (rs > 0 && ra > 0 && gp >= 1) map[ab] = { rs: rs, ra: ra, gp: gp };
                });
            });
            state.liveContext.teamSeason = map; state.liveContext.teamSeasonLoaded = true;
            var priorUrl = 'https://statsapi.mlb.com/api/v1/standings?leagueId=103,104&season=' + priorSeasonYear() + '&standingsTypes=regularSeason&_=' + encodeURIComponent(UI_BUILD);
            return fetchJson(priorUrl, { cache: 'default' }).then(function (pd) {
                var pm = {};
                (pd && pd.records || []).forEach(function (rec) {
                    (rec.teamRecords || []).forEach(function (t) {
                        var ab = id2abbr[t.team && t.team.id]; if (!ab) return;
                        var rs = Number(t.runsScored), ra = Number(t.runsAllowed), gp = Number(t.gamesPlayed);
                        if (rs > 0 && ra > 0 && gp >= 100) pm[ab] = { rspg: rs / gp, rapg: ra / gp };
                    });
                });
                // Half of last season's distance from league average carries over.
                var keys = Object.keys(pm), lgp = 0;
                keys.forEach(function (k) { lgp += pm[k].rspg; });
                if (keys.length >= 20) {
                    lgp /= keys.length;
                    keys.forEach(function (k) { pm[k] = { rspg: lgp + 0.5 * (pm[k].rspg - lgp), rapg: lgp + 0.5 * (pm[k].rapg - lgp) }; });
                    state.liveContext.teamPrior = pm;
                }
                return map;
            }).catch(function () { return map; });
        }).catch(function () { state.liveContext.teamSeasonLoaded = true; return null; });
    }
    // Log5 of the two clubs' season run differentials plus the home edge, or null without data.
    function seasonPriorHomeWin(away, home) {
        var a = teamSeasonPythag(away), h = teamSeasonPythag(home);
        if (a == null || h == null) return null;
        var d = h + a - 2 * h * a;
        return clamp((d > 0 ? (h - h * a) / d : 0.5) + (labNeutral ? 0 : 0.035), 0.20, 0.80);
    }
    function logOdds(p) { return Math.log(p / (1 - p)); }
    // How far one run of expected margin moves the simulated win log odds (measured on the engine).
    var LOG_ODDS_PER_RUN = 0.42;
    function teamSeasonPythag(team) {
        if (!team || team.era !== 'current') return null;
        var s = marcelTeamSeason(team.abbreviation);
        if (!s) return null;
        var ex = 1.83, rs = Math.pow(s.rs, ex), ra = Math.pow(s.ra, ex);
        return (rs + ra) > 0 ? rs / (rs + ra) : null;
    }
    // REAL_RSRA_BLEND_20260630 helpers.
    // League average runs/team/game across whatever teams are loaded (>=10 teams needed).
    function leagueRunBaseline() {
        var ts = state.liveContext.teamSeason; if (!ts) return null;
        var s = 0, c = 0;
        Object.keys(ts).forEach(function (k) { var x = ts[k]; if (x && x.gp > 0) { s += x.rs / x.gp; c++; } });
        return c >= 10 ? s / c : null;
    }
    // Matchup-runs (Bill James): offense team's real RS/g x defense team's real RA/g /
    // league RS/g. Uses pre-game season-to-date RS/RA (current standings live; injected
    // as-of-game-date in backtest) so there is no look-ahead in this term.
    function teamRealRunExp(off, def) {
        if (!off || off.era !== 'current' || !def || def.era !== 'current') return null;
        var ts = state.liveContext.teamSeason; if (!ts) return null;
        var o = marcelTeamSeason(off.abbreviation), d = marcelTeamSeason(def.abbreviation), lg = leagueRunBaseline();
        if (!o || !d || !lg) return null;
        return clamp((o.rs / o.gp) * (d.ra / d.gp) / lg, 1.6, 9.4);
    }
    function playerStatsUrl(playerId, group) {
        return 'https://statsapi.mlb.com/api/v1/people/' + encodeURIComponent(playerId) +
            '/stats?stats=season&group=' + encodeURIComponent(group) +
            '&season=' + encodeURIComponent(seasonYear()) +
            '&_=' + encodeURIComponent(UI_BUILD);
    }
    function fetchPlayerSeasonStats(playerId, group) {
        if (!playerId) return Promise.resolve(null);
        state.liveContext.playerStats = state.liveContext.playerStats || {};
        var cacheKey = playerId + ':' + group;
        if (Object.prototype.hasOwnProperty.call(state.liveContext.playerStats, cacheKey)) {
            return Promise.resolve(state.liveContext.playerStats[cacheKey]);
        }
        return fetchJson(playerStatsUrl(playerId, group), { cache: 'default' }).then(function (data) {
            var split = data && data.stats && data.stats[0] && data.stats[0].splits && data.stats[0].splits[0];
            var stat = split && split.stat || null;
            state.liveContext.playerStats = state.liveContext.playerStats || {};
            state.liveContext.playerStats[cacheKey] = stat;
            return stat;
        }).catch(function () {
            state.liveContext.playerStats = state.liveContext.playerStats || {};
            state.liveContext.playerStats[cacheKey] = null;
            return null;
        });
    }
    function cachedPlayerStat(playerId, group) {
        var key = playerId + ':' + group;
        return state.liveContext.playerStats && state.liveContext.playerStats[key] || null;
    }
    function playerProfileUrl(playerId) {
        return 'https://statsapi.mlb.com/api/v1/people/' + encodeURIComponent(playerId) + '?_=' + encodeURIComponent(UI_BUILD);
    }
    function fetchPlayerProfile(playerId) {
        if (!playerId) return Promise.resolve(null);
        state.liveContext.playerProfiles = state.liveContext.playerProfiles || {};
        if (Object.prototype.hasOwnProperty.call(state.liveContext.playerProfiles, playerId)) {
            return Promise.resolve(state.liveContext.playerProfiles[playerId]);
        }
        return fetchJson(playerProfileUrl(playerId), { cache: 'default' }).then(function (data) {
            var p = data && data.people && data.people[0] || null;
            state.liveContext.playerProfiles = state.liveContext.playerProfiles || {};
            state.liveContext.playerProfiles[playerId] = p;
            return p;
        }).catch(function () {
            state.liveContext.playerProfiles = state.liveContext.playerProfiles || {};
            state.liveContext.playerProfiles[playerId] = null;
            return null;
        });
    }
    function cachedPlayerProfile(playerId) {
        return state.liveContext.playerProfiles && state.liveContext.playerProfiles[playerId] || null;
    }
    function pitchHandOf(playerId) {
        var p = cachedPlayerProfile(playerId);
        return p && p.pitchHand && p.pitchHand.code || null;
    }
    function batSideOf(playerId) {
        var p = cachedPlayerProfile(playerId);
        return p && p.batSide && p.batSide.code || null;
    }
    function playerSplitsUrl(playerId, group) {
        return 'https://statsapi.mlb.com/api/v1/people/' + encodeURIComponent(playerId) +
            '/stats?stats=statSplits&group=' + encodeURIComponent(group) +
            '&sitCodes=vl,vr&season=' + encodeURIComponent(seasonYear()) +
            '&_=' + encodeURIComponent(UI_BUILD);
    }
    function fetchPlayerSplits(playerId, group) {
        if (!playerId) return Promise.resolve(null);
        state.liveContext.playerSplits = state.liveContext.playerSplits || {};
        var key = playerId + ':' + group;
        if (Object.prototype.hasOwnProperty.call(state.liveContext.playerSplits, key)) {
            return Promise.resolve(state.liveContext.playerSplits[key]);
        }
        return fetchJson(playerSplitsUrl(playerId, group), { cache: 'default' }).then(function (data) {
            var splits = data && data.stats && data.stats[0] && Array.isArray(data.stats[0].splits) ? data.stats[0].splits : [];
            var byCode = {};
            splits.forEach(function (s) {
                var code = s && s.split && s.split.code;
                if (code) byCode[code] = s.stat || null;
            });
            state.liveContext.playerSplits = state.liveContext.playerSplits || {};
            state.liveContext.playerSplits[key] = byCode;
            return byCode;
        }).catch(function () {
            state.liveContext.playerSplits = state.liveContext.playerSplits || {};
            state.liveContext.playerSplits[key] = null;
            return null;
        });
    }
    // ROSTER_STATS_BATCH_20261105: the first run of a matchup made about 51 statsapi calls
    // per club, one per stat line. This reads the same lines in one people call: statsapi
    // returns them identically to the per player endpoints (splits[0] is the combined line
    // for a traded player; evidence/mlb/batch_probe.js), and it stores them under the same
    // keys with the same rules (null when a player has no line), so outputs do not change.
    function rosterStatsBatchUrl(ids) {
        return 'https://statsapi.mlb.com/api/v1/people?personIds=' + ids.map(encodeURIComponent).join(',')
            + '&hydrate=stats(group=[hitting,pitching],type=[season,statSplits],sitCodes=[vl,vr],season=' + seasonYear() + ')'
            + '&_=' + encodeURIComponent(UI_BUILD);
    }
    function statBlock(person, type, group) {
        return (person.stats || []).filter(function (s) {
            return s.type && s.type.displayName === type && s.group && s.group.displayName === group;
        })[0] || null;
    }
    function fetchRosterStatsBatch(hitterIds, pitcherIds) {
        var lc = state.liveContext;
        lc.playerStats = lc.playerStats || {}; lc.playerSplits = lc.playerSplits || {}; lc.playerProfiles = lc.playerProfiles || {};
        function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
        var wantHit = hitterIds.filter(function (id) { return !has(lc.playerStats, id + ':hitting') || !has(lc.playerSplits, id + ':hitting'); });
        var wantArm = pitcherIds.filter(function (id) { return !has(lc.playerStats, id + ':pitching') || !has(lc.playerProfiles, id); });
        var ids = wantHit.concat(wantArm).map(String).filter(function (id, i, a) { return a.indexOf(id) === i; });
        if (!ids.length) return Promise.resolve(null);
        return fetchJson(rosterStatsBatchUrl(ids), { cache: 'default' }).then(function (data) {
            if (!data || !Array.isArray(data.people)) return null;
            var live = state.liveContext;
            live.playerStats = live.playerStats || {}; live.playerSplits = live.playerSplits || {}; live.playerProfiles = live.playerProfiles || {};
            var byId = {};
            data.people.forEach(function (p) { byId[String(p.id)] = p; });
            function seasonLine(person, group) {
                var b = statBlock(person, 'season', group);
                var split = b && b.splits && b.splits[0];
                return split && split.stat || null;
            }
            wantHit.forEach(function (id) {
                var person = byId[String(id)]; if (!person) return;
                live.playerStats[id + ':hitting'] = seasonLine(person, 'hitting');
                var b = statBlock(person, 'statSplits', 'hitting');
                var byCode = {};
                (b && b.splits || []).forEach(function (s) {
                    var code = s && s.split && s.split.code;
                    if (code) byCode[code] = s.stat || null;
                });
                live.playerSplits[id + ':hitting'] = byCode;
            });
            wantArm.forEach(function (id) {
                var person = byId[String(id)]; if (!person) return;
                live.playerStats[id + ':pitching'] = seasonLine(person, 'pitching');
                live.playerProfiles[id] = { id: person.id, fullName: person.fullName, pitchHand: person.pitchHand || null, batSide: person.batSide || null };
            });
            return null;
        }).catch(function () { return null; });
    }
    function cachedPlayerSplitVs(playerId, group, vsHand) {
        var key = playerId + ':' + group;
        var byCode = state.liveContext.playerSplits && state.liveContext.playerSplits[key] || null;
        if (!byCode) return null;
        if (vsHand === 'L') return byCode.vl || null;
        if (vsHand === 'R') return byCode.vr || null;
        return null;
    }
    function injuredRosterUrl(team) {
        var teamId = team && MLB_TEAM_IDS[team.abbreviation];
        return teamId ? 'https://statsapi.mlb.com/api/v1/teams/' + teamId + '/roster?rosterType=fullRoster&_=' + encodeURIComponent(UI_BUILD) : '';
    }
    function fetchInjuredRoster(team) {
        if (!team || team.era !== 'current') return Promise.resolve(null);
        state.liveContext.teamInjured = state.liveContext.teamInjured || {};
        // INJURED_LIST_TTL_20261101: the injured list was cached for the whole
        // browser session, so a pitcher activated (or placed on the IL) after the
        // first simulation stayed wrong until a reload. It now refreshes on the
        // same clock as the transaction feed.
        state.liveContext.teamInjuredAt = state.liveContext.teamInjuredAt || {};
        var injAt = state.liveContext.teamInjuredAt[team.abbreviation];
        if (Object.prototype.hasOwnProperty.call(state.liveContext.teamInjured, team.abbreviation)
            && (!injAt || (Date.now() - injAt) < TRANSACTIONS_TTL_MS)) {
            return Promise.resolve(state.liveContext.teamInjured[team.abbreviation]);
        }
        var url = injuredRosterUrl(team);
        if (!url) return Promise.resolve(null);
        return fetchJson(url, { cache: 'no-store' }).then(function (data) {
            var list = (Array.isArray(data && data.roster) ? data.roster : []).filter(function (p) {
                var desc = p && p.status && p.status.description || '';
                return /^Injured\b/i.test(desc);
            }).map(function (p) {
                return {
                    name: p.person && p.person.fullName || '',
                    position: p.position && (p.position.abbreviation || p.position.name) || '',
                    status: p.status && p.status.description || ''
                };
            });
            state.liveContext.teamInjured[team.abbreviation] = list;
            state.liveContext.teamInjuredAt[team.abbreviation] = Date.now();
            if (state.liveContext.injuryFetchFailed) delete state.liveContext.injuryFetchFailed[team.abbreviation];
            return list;
        }).catch(function () {
            state.liveContext.injuryFetchFailed = state.liveContext.injuryFetchFailed || {};
            state.liveContext.injuryFetchFailed[team.abbreviation] = Date.now();
            return null;
        });
    }
    // LINEUP_INTEGRITY_20260722: same-day transaction detection. Any move made
    // today (option, recall, IL placement, trade, release, DFA) invalidates a
    // cached lineup, so the signature of today's transactions is part of the
    // roster cache key.
    var TRANSACTIONS_TTL_MS = 300000;
    // How many recent completed games to walk back through looking for a usable
    // starting lineup before giving up and using the active-roster fallback.
    var MAX_LINEUP_LOOKBACK_GAMES = 5;
    function fetchTodaysTransactions(team) {
        var teamId = team && MLB_TEAM_IDS[team.abbreviation];
        if (!teamId) return Promise.resolve([]);
        state.liveContext.teamTransactions = state.liveContext.teamTransactions || {};
        var cached = state.liveContext.teamTransactions[team.abbreviation];
        if (cached && (Date.now() - cached.fetchedAt) < TRANSACTIONS_TTL_MS) return Promise.resolve(cached.list);
        var day = todayIsoLocal();
        var url = 'https://statsapi.mlb.com/api/v1/transactions?teamId=' + teamId + '&startDate=' + day + '&endDate=' + day;
        return fetchJson(url, { cache: 'no-store' }).then(function (data) {
            var list = (Array.isArray(data && data.transactions) ? data.transactions : []).map(function (t) {
                return {
                    id: t.id || null,
                    type: t.typeDesc || t.typeCode || '',
                    player: t.person && t.person.fullName || '',
                    playerId: t.person && t.person.id || null,
                    description: t.description || ''
                };
            });
            state.liveContext.teamTransactions[team.abbreviation] = { fetchedAt: Date.now(), list: list };
            return list;
        }).catch(function () {
            state.liveContext.teamTransactions[team.abbreviation] = { fetchedAt: Date.now(), list: (cached && cached.list) || [] };
            return (cached && cached.list) || [];
        });
    }
    function transactionSignature(team) {
        var cached = state.liveContext.teamTransactions && state.liveContext.teamTransactions[team && team.abbreviation];
        if (!cached || !cached.list) return '';
        return cached.list.map(function (t) { return t.id || (t.type + ':' + t.playerId); }).sort().join(',');
    }
    function pitcherQualityFromEra(era) {
        var n = Number(era);
        if (!Number.isFinite(n)) return 100;
        return Math.round(clamp(100 + (4.30 - n) * 12, 78, 130));
    }
    /**
     * PITCHER_QUALITY_20260827 -- rate a starter on something that holds up.
     *
     * pitcherQualityFromEra maps earned run average straight onto a thirty-point
     * quality scale with no regression whatsoever, so a pitcher with thirty
     * innings and a 2.10 earned run average is rated 126: the same as a man who
     * has done it for two hundred innings. That rating then moves team strength
     * through a coefficient of 0.24 per point and the run anchor through 0.022 per
     * point, which is a large lever on a small sample.
     *
     * Earned run average is also the least stable pitching input there is. This
     * project measured year-over-year correlations of 0.24 to 0.46 for ERA against
     * 0.64 to 0.70 for strikeout-minus-walk rate, and built a regressed K-BB
     * quality table on a 350-batter prior for exactly that reason. The engine was
     * not consulting it.
     *
     * When a quality table is supplied it is used, keyed by player id. Without one
     * nothing changes: the same ERA mapping, the same numbers.
     */

    // MARCEL_PRIOR_20261101 -- regress season-to-date numbers toward each player's and
    // club's OWN previous season, not toward league average. Measured on a point-in-time
    // replay of all 2,429 games of 2026 through this engine: Brier 0.24840 -> 0.24611
    // (paired -0.0023, 95% CI -0.0039 to -0.0007); untuned first setting on Mar-Jun
    // -0.0033 [-0.0055, -0.0011]. No market price is read anywhere in this.
    var MARCEL_TEAM_GAMES = 60;   // games of last season's RS/RA added to this season's
    var MARCEL_HITTER_PA = 400;   // PA of last season's (regressed) OPS added to a hitter's
    var MARCEL_STARTER_OUTS = 300; // outs of last season's (regressed) ERA added to a pitcher's
    function priorSeasonYear() { return String(Number(seasonYear()) - 1); }
    function marcelTeamSeason(abbr) {
        var ts = state.liveContext.teamSeason; var s = ts && ts[abbr]; if (!s) return null;
        var tp = state.liveContext.teamPrior; var t = tp && tp[abbr];
        if (!t) return s.gp >= 10 ? s : null;
        return { rs: s.rs + MARCEL_TEAM_GAMES * t.rspg, ra: s.ra + MARCEL_TEAM_GAMES * t.rapg, gp: s.gp + MARCEL_TEAM_GAMES, rawGp: s.gp };
    }
    function priorLine(id, group) {
        var p = state.liveContext.priorStats && state.liveContext.priorStats[String(id)];
        return p ? p[group] || null : null;
    }
    function marcelPriorOps(id) {
        var h = priorLine(id, 'hitting');
        var LG = 0.715, K0 = 200;
        var pa = h ? Number(h.plateAppearances || 0) : 0;
        if (!(pa > 0)) return LG - 0.030;
        var ab = Number(h.atBats || 0), bb = Number(h.baseOnBalls || 0), hbp = Number(h.hitByPitch || 0), sf = Number(h.sacFlies || 0);
        var hits = Number(h.hits || 0);
        var tb = hits + Number(h.doubles || 0) + 2 * Number(h.triples || 0) + 3 * Number(h.homeRuns || 0);
        var obpDen = ab + bb + hbp + sf;
        var ops = (obpDen > 0 ? (hits + bb + hbp) / obpDen : 0) + (ab > 0 ? tb / ab : 0);
        return (pa * ops + K0 * LG) / (pa + K0);
    }
    function marcelEra(mlbId) {
        if (!mlbId || !state.liveContext.priorStats) return null;
        var LG = 4.20, PK = 150;
        var p = priorLine(mlbId, 'pitching');
        var pOuts = p ? Number(p.outs || 0) : 0;
        var prior = pOuts > 0 ? (27 * Number(p.earnedRuns || 0) + LG * PK) / (pOuts + PK) : LG + 0.30;
        var st = cachedPlayerStat(mlbId, 'pitching');
        var outs = st ? ipStringToOuts(st.inningsPitched) : 0; var er = st ? Number(st.earnedRuns || 0) : 0;
        return (27 * er + prior * MARCEL_STARTER_OUTS) / (outs + MARCEL_STARTER_OUTS);
    }
    // One request per roster: last season's lines for the nine hitters and the arms.
    // A traded player comes back as one combined split (no team) plus one per club.
    function fetchPriorSeasonLines(ids) {
        var have = state.liveContext.priorStats || {};
        var want = ids.map(String).filter(function (id, i, a) { return id && a.indexOf(id) === i && !have[id]; });
        if (!want.length) return Promise.resolve(null);
        var url = 'https://statsapi.mlb.com/api/v1/people?personIds=' + want.map(encodeURIComponent).join(',')
            + '&hydrate=stats(group=[hitting,pitching],type=[season],season=' + priorSeasonYear() + ')&_=' + encodeURIComponent(UI_BUILD);
        return fetchJson(url, { cache: 'default' }).then(function (data) {
            var got = {};
            (data && data.people || []).forEach(function (person) {
                var rec = { hitting: null, pitching: null };
                (person.stats || []).forEach(function (s) {
                    var g = s.group && s.group.displayName; if (g !== 'hitting' && g !== 'pitching') return;
                    var splits = s.splits || []; if (!splits.length) return;
                    var total = splits.filter(function (x) { return !x.team; })[0] || splits[0];
                    rec[g] = total.stat || null;
                });
                got[String(person.id)] = rec;
            });
            if (!data || !Array.isArray(data.people)) return null;
            var store = state.liveContext.priorStats || {};
            want.forEach(function (id) { store[id] = got[id] || { hitting: null, pitching: null }; });
            state.liveContext.priorStats = store;
            return null;
        }).catch(function () { return null; });
    }
    function pitcherQualityFor(mlbId, era) {
        var marcel = marcelEra(mlbId); if (marcel != null) return pitcherQualityFromEra(marcel);
        var t = (typeof window !== 'undefined' && window.TMR_MLB_PITCHER_QUALITY) || null;
        if (t && mlbId) {
            var row = t[String(mlbId)];
            var q = row && (Number.isFinite(row.quality) ? row.quality : Number(row));
            if (Number.isFinite(q)) return Math.round(clamp(q, 78, 130));
        }
        return pitcherQualityFromEra(era);
    }

    function playerPositionLabel(player) {
        return String(player && player.position || '').toUpperCase();
    }
    function rosterSortValue(player) {
        var position = playerPositionLabel(player);
        var order = { CF: 1, SS: 2, RF: 3, '1B': 4, '3B': 5, LF: 6, DH: 7, '2B': 8, C: 9, OF: 10, IF: 11 };
        return order[position] || 20;
    }
    function playerBlockedForTeam(team, name) {
        var blocked = team && REPORTED_MISMATCHED_CURRENT_NAMES[team.abbreviation];
        return !!(blocked && blocked[normalizeName(name)]);
    }
    function playerBelongsToTeam(player, team) {
        if (!team || team.era !== 'current' || !player) return !!player;
        var expectedId = MLB_TEAM_IDS[team.abbreviation];
        if (!expectedId) return false;
        if (playerBlockedForTeam(team, player.name)) return false;
        return String(player.teamId || '') === String(expectedId);
    }
    function validatedRosterForTeam(team, roster) {
        if (!roster || !Array.isArray(roster.players)) return null;
        if (team && team.era === 'current' && String(roster.teamId || '') !== String(MLB_TEAM_IDS[team.abbreviation] || '')) return null;
        var players = roster.players.filter(function (player) { return playerBelongsToTeam(player, team); });
        if (!players.length) return null;
        var pitchers = players.filter(function (player) { return /^(P|SP|RP|CP)$|Relief|Pitcher/i.test(String(player.position || '')); });
        var hitters = players.filter(function (player) { return !/^(P|SP|RP|CP)$|Relief|Pitcher/i.test(String(player.position || '')); });
        if (team && team.era === 'current' && (hitters.length < MIN_CURRENT_ROSTER_BATTERS || pitchers.length < MIN_CURRENT_ROSTER_PITCHERS)) return null;
        return Object.assign({}, roster, {
            count: players.length,
            relievers: pitchers.length,
            players: players,
            summary: players.length + ' verified active roster players'
        });
    }
    function collectEspnTeamRoster(data, team) {
        var players = [];
        var groups = Array.isArray(data && data.athletes) ? data.athletes : [];
        groups.forEach(function (group) {
            var groupPosition = group && (group.position || group.displayName || group.name) || '';
            (group.items || group.athletes || []).forEach(function (item) {
                var name = item && (item.displayName || item.fullName || item.name);
                if (!name) return;
                var position = item.position && (item.position.abbreviation || item.position.displayName || item.position.name) || groupPosition;
                players.push({ name: name, position: position, teamId: String(MLB_TEAM_IDS[team && team.abbreviation] || '') });
            });
        });
        var seen = {};
        players = players.filter(function (player) {
            var key = normalizeName(player.name);
            if (seen[key]) return false;
            seen[key] = true;
            return true;
        });
        var hitters = players.filter(function (player) { return !/Pitcher|P$|SP|RP|CP/i.test(player.position); }).sort(function (a, b) { return rosterSortValue(a) - rosterSortValue(b); });
        var pitchers = players.filter(function (player) { return /Pitcher|P$|SP|RP|CP/i.test(player.position); });
        return validatedRosterForTeam(team, {
            teamId: String(MLB_TEAM_IDS[team && team.abbreviation] || ''),
            count: players.length,
            relievers: pitchers.length,
            players: hitters.concat(pitchers),
            summary: players.length + ' ESPN roster players',
            source: 'ESPN roster endpoint'
        });
    }
    // LINEUP_USAGE_20261105: with no posted lineup and no game in the last 21 days
    // (the offseason) hitters used to sort by position label, so a club fielded four
    // shortstops and no catcher, and Judge hit eighth. A baked table of what every
    // hitter really did last season (starts, average slot, starts by position; built
    // by scripts/build_mlb_lineup_usage.js) now sets the nine, their positions and the
    // order, from whoever is on the active roster today. It is fetched only when a
    // club has no lineup, and the module scope keeps it across context rebuilds.
    var LINEUP_USAGE_SEASON = 2026;
    var LINEUP_USAGE_URL = '/static/data/mlb-lineup-usage-' + LINEUP_USAGE_SEASON + '.json';
    var lineupUsageTable = null;
    var lineupUsagePromise = null;
    function fetchLineupUsage() {
        if (lineupUsageTable) return Promise.resolve(lineupUsageTable);
        if (!lineupUsagePromise) {
            lineupUsagePromise = fetchJson(LINEUP_USAGE_URL + '?_=' + encodeURIComponent(UI_BUILD), { cache: 'default' }).then(function (t) {
                lineupUsageTable = t && t.players ? t : null;
                return lineupUsageTable;
            }).catch(function () { lineupUsagePromise = null; return null; });
        }
        return lineupUsagePromise;
    }
    var FIELD_POSITIONS = ['C', 'SS', 'CF', '2B', '3B', 'RF', 'LF', '1B'];
    var OUTFIELD_POSITIONS = ['LF', 'CF', 'RF'];
    // Eight fielders and a DH from `pool`, each man at the spot he actually played most
    // (largest start count first, so a regular is never pushed off his position by a
    // part timer). Spots nobody played go to a roster-listed man at that position, then
    // any outfielder for an outfield spot, then whoever is left. Returns null if nine
    // cannot be fielded or there is no catcher.
    function assignFieldableNine(pool, usageOf) {
        var taken = {};
        var byPos = {};
        function keyOf(p) { return String(p.mlbId || normalizeName(p.name)); }
        function place(p, pos) { taken[keyOf(p)] = true; byPos[pos] = p; }
        var claims = [];
        pool.forEach(function (p, index) {
            var u = usageOf(p);
            if (!u || !u.p) return;
            FIELD_POSITIONS.forEach(function (pos) {
                if (u.p[pos]) claims.push({ p: p, pos: pos, n: u.p[pos], index: index });
            });
        });
        claims.sort(function (a, b) { return (b.n - a.n) || (a.index - b.index); });
        claims.forEach(function (c) {
            if (!byPos[c.pos] && !taken[keyOf(c.p)]) place(c.p, c.pos);
        });
        function starts(p) { var u = usageOf(p); return u ? (u.s || 0) : 0; }
        function free() {
            return pool.filter(function (p) { return !taken[keyOf(p)]; }).sort(function (a, b) { return starts(b) - starts(a); });
        }
        FIELD_POSITIONS.forEach(function (pos) {
            if (byPos[pos]) return;
            var rest = free();
            var pick = rest.filter(function (p) { return playerPositionLabel(p) === pos; })[0];
            if (!pick && OUTFIELD_POSITIONS.indexOf(pos) !== -1) {
                pick = rest.filter(function (p) { var l = playerPositionLabel(p); return l === 'OF' || OUTFIELD_POSITIONS.indexOf(l) !== -1; })[0];
            }
            if (!pick && pos !== 'C') pick = rest[0];
            if (pick) place(pick, pos);
        });
        if (!byPos.C) return null;
        var dh = free().filter(function (p) { return playerPositionLabel(p) !== 'C' || free().length === 1; })[0] || free()[0];
        if (dh) place(dh, 'DH');
        var nine = FIELD_POSITIONS.concat(['DH']).map(function (pos) {
            return byPos[pos] ? Object.assign({}, byPos[pos], { position: pos }) : null;
        });
        return nine.every(Boolean) ? nine : null;
    }
    function usualLineupFromUsage(activeRoster, team) {
        var table = lineupUsageTable;
        if (!table || !table.players) return null;
        function usageOf(p) { return p && p.mlbId ? table.players[String(p.mlbId)] || null : null; }
        // A pitcher only joins this pool if he really started as a hitter (a two way man).
        var pool = activeRoster.filter(function (p) {
            var isArm = /Pitcher|P$|SP|RP|CP/i.test(p.position);
            return !isArm || !!usageOf(p);
        });
        var nine = assignFieldableNine(pool, usageOf);
        if (!nine) return null;
        function slot(p) { var u = usageOf(p); return u ? u.o : 8; }
        nine.sort(function (a, b) {
            return (slot(a) - slot(b)) || (((usageOf(b) || {}).s || 0) - ((usageOf(a) || {}).s || 0));
        });
        return {
            players: nine.map(function (p) { return { name: p.name, mlbId: p.mlbId, position: p.position }; }),
            source: 'Usual ' + table.season + ' batting order, current active roster',
            confirmed: false,
            lineupStatus: 'usual',
            sourceSeason: table.season,
            fetchedAt: Date.now(),
            substitutesRejected: []
        };
    }
    // Last resort when the usage table did not load: still one man per position with a
    // catcher, in the old position order. It stays labelled as no set batting order.
    function fieldableRosterOrder(hitters) {
        var nine = assignFieldableNine(hitters, function () { return null; });
        if (!nine) return hitters;
        nine.sort(function (a, b) { return rosterSortValue(a) - rosterSortValue(b); });
        var used = {};
        nine.forEach(function (p) { used[normalizeName(p.name)] = true; });
        return nine.concat(hitters.filter(function (p) { return !used[normalizeName(p.name)]; }));
    }
    function collectMlbTeamRoster(data, team, recentLineup) {
        var expectedId = MLB_TEAM_IDS[team && team.abbreviation];
        var players = [];
        (Array.isArray(data && data.roster) ? data.roster : []).forEach(function (entry) {
            var name = entry && entry.person && entry.person.fullName;
            var position = entry && entry.position && (entry.position.abbreviation || entry.position.name);
            var teamId = entry && (entry.parentTeamId || entry.teamId || expectedId);
            var statusCode = entry && entry.status && entry.status.code;
            var personId = entry && entry.person && entry.person.id;
            if (!name || !position) return;
            if (statusCode && statusCode !== 'A') return;
            players.push({ name: name, position: position, teamId: String(teamId || ''), mlbId: personId || null });
        });
        var seen = {};
        players = players.filter(function (player) {
            var key = normalizeName(player.name);
            if (seen[key]) return false;
            seen[key] = true;
            return true;
        });
        // TEAM_INJURED_UNCONDITIONAL_20260727: previously only computed inside the
        // recentLineup branch below, so it protected lineup-backfill slots but
        // nothing else - a day-to-day/IL-flagged player who still shows
        // statusCode 'A' on the plain active-roster feed (real MLB: day-to-day
        // players routinely stay on the 26-man active list) could still appear in
        // the base hitters/pitchers pool, the bench (evBuildBench draws straight
        // from this), and the no-recent-lineup "active roster" fallback order.
        // Computed once here so every downstream consumer shares the same filter.
        var injuredList = (state.liveContext.teamInjured && state.liveContext.teamInjured[team && team.abbreviation]) || [];
        var injuredByName = {};
        injuredList.forEach(function (p) { if (p && p.name) injuredByName[normalizeName(p.name)] = p.status || 'injured list'; });
        var activePlayers = players.filter(function (player) { return !injuredByName[normalizeName(player.name)]; });
        var hitters = activePlayers.filter(function (player) { return !/Pitcher|P$|SP|RP|CP/i.test(player.position); }).sort(function (a, b) { return rosterSortValue(a) - rosterSortValue(b); });
        var pitchers = activePlayers.filter(function (player) { return /Pitcher|P$|SP|RP|CP/i.test(player.position); });
        var orderedHitters = [];
        var lineupRemovals = [];
        var lineupBackfills = [];
        if (!recentLineup) recentLineup = usualLineupFromUsage(activePlayers, team);
        if (recentLineup && Array.isArray(recentLineup.players) && recentLineup.players.length >= 9) {
            var activeByName = {};
            var activeById = {};
            players.forEach(function (player) {
                activeByName[normalizeName(player.name)] = player;
                if (player.mlbId) activeById[String(player.mlbId)] = player;
            });
            // injuredByName is already computed above (TEAM_INJURED_UNCONDITIONAL_20260727).
            // LINEUP_INTEGRITY_20260722 - hierarchy step 3. An official lineup posted
            // for TODAY is authoritative and is trusted as-is. A carried-forward
            // "recent" lineup is only a projection, so every slot must still be a
            // player who is on the team's active roster RIGHT NOW: anyone optioned,
            // designated, traded, released or placed on the IL since that game gets
            // dropped here (matched by MLB player id first, name only as a fallback).
            var officialToday = recentLineup.lineupStatus === 'confirmed' || recentLineup.lineupStatus === 'posted';
            var usedKeys = {};
            orderedHitters = recentLineup.players.slice(0, 9).map(function (player, index) {
                var active = (player.mlbId && activeById[String(player.mlbId)]) || activeByName[normalizeName(player.name)] || null;
                var slot = index + 1;
                if (playerBlockedForTeam(team, player.name)) {
                    lineupRemovals.push({ slot: slot, name: player.name, reason: 'blocked (reported roster mismatch)' });
                    return null;
                }
                if (!officialToday) {
                    if (!active) {
                        lineupRemovals.push({ slot: slot, name: player.name, reason: 'no longer on the active roster (optioned, traded, released or IL)' });
                        return null;
                    }
                    if (injuredByName[normalizeName(player.name)]) {
                        lineupRemovals.push({ slot: slot, name: player.name, reason: injuredByName[normalizeName(player.name)] });
                        return null;
                    }
                }
                var key = String(player.mlbId || normalizeName(player.name));
                if (usedKeys[key]) {
                    lineupRemovals.push({ slot: slot, name: player.name, reason: 'duplicate lineup entry' });
                    return null;
                }
                usedKeys[key] = true;
                var position = player.position || (active && active.position) || '';
                if (!isDefensivePosition(position)) position = (active && isDefensivePosition(active.position)) ? active.position : 'DH';
                return Object.assign({}, active || {}, {
                    name: player.name,
                    position: position,
                    teamId: String(expectedId || ''),
                    battingOrder: slot * 100,
                    mlbId: player.mlbId || (active && active.mlbId) || null
                });
            });
            // Hierarchy step 4: refill emptied slots ONLY from the current active
            // roster, best available position first, never duplicating a player.
            if (lineupRemovals.length) {
                var bench = hitters.filter(function (p) {
                    return !usedKeys[String(p.mlbId || normalizeName(p.name))] && !injuredByName[normalizeName(p.name)];
                });
                // Track which defensive spots the surviving starters already cover so a
                // backfill does not field a second catcher / second shortstop. A bench
                // player whose spot is taken is still eligible - he just slots in at DH.
                var filledPositions = {};
                orderedHitters.forEach(function (p) {
                    if (p && isDefensivePosition(p.position) && p.position !== 'DH') filledPositions[String(p.position).toUpperCase()] = true;
                });
                orderedHitters = orderedHitters.map(function (player, index) {
                    if (player) return player;
                    // Prefer a bench bat who covers a position nobody else is playing.
                    var pickIndex = -1;
                    for (var b = 0; b < bench.length; b += 1) {
                        var pos = String(bench[b].position || '').toUpperCase();
                        if (isDefensivePosition(pos) && pos !== 'DH' && !filledPositions[pos]) { pickIndex = b; break; }
                    }
                    if (pickIndex === -1) pickIndex = 0;
                    var pick = bench.splice(pickIndex, 1)[0];
                    if (!pick) return null;
                    usedKeys[String(pick.mlbId || normalizeName(pick.name))] = true;
                    var pos2 = String(pick.position || '').toUpperCase();
                    var assigned = (isDefensivePosition(pos2) && pos2 !== 'DH' && !filledPositions[pos2]) ? pos2 : 'DH';
                    if (assigned !== 'DH') filledPositions[assigned] = true;
                    lineupBackfills.push({ slot: index + 1, name: pick.name, position: assigned });
                    return Object.assign({}, pick, {
                        teamId: String(expectedId || ''),
                        battingOrder: (index + 1) * 100,
                        position: assigned
                    });
                });
            }
            // Hierarchy step 5: only a complete, de-duplicated 9 counts as a lineup.
            orderedHitters = orderedHitters.filter(Boolean);
            if (orderedHitters.length < 9) orderedHitters = [];
        }
        // Only claim a lineup-backed order when we actually applied 9 ordered hitters.
        // Otherwise fall back honestly to the active-roster (no set batting order).
        var appliedLineup = orderedHitters.length >= 9;
        if (appliedLineup) {
            var used = {};
            orderedHitters.forEach(function (player) { used[normalizeName(player.name)] = true; });
            hitters = orderedHitters.concat(hitters.filter(function (player) { return !used[normalizeName(player.name)]; }));
        } else {
            hitters = fieldableRosterOrder(hitters);
        }
        var lineupStatus = appliedLineup ? (recentLineup.lineupStatus || (recentLineup.confirmed ? 'confirmed' : 'recent')) : 'roster';
        var lineupConfirmed = lineupStatus === 'confirmed';
        var LINEUP_LABELS = {
            confirmed: {
                source: "Today's confirmed MLB lineup (live/final game) plus verified MLB active roster endpoint",
                lineupSource: "Today's confirmed MLB lineup",
                badge: 'Confirmed lineup (MLB, today)'
            },
            posted: {
                source: "Today's posted MLB starting lineup (pregame, not yet final) plus verified MLB active roster endpoint",
                lineupSource: "Today's posted MLB starting lineup (pregame)",
                badge: 'Posted lineup (today, pregame)'
            },
            projected: {
                source: 'Projected nine from the club\'s season starts, roster moves and the opposing starter plus verified MLB active roster endpoint',
                lineupSource: 'Projected nine (season starts, roster moves, opposing starter)',
                badge: 'Projected nine (model)'
            },
            recent: {
                source: 'Projected from most recent game starting lineup plus verified MLB active roster endpoint',
                lineupSource: 'Projected from most recent game starting lineup',
                badge: 'Projected from last game'
            },
            usual: {
                source: 'Usual ' + LINEUP_USAGE_SEASON + ' batting order and positions (most used, from every ' + LINEUP_USAGE_SEASON + ' box score) applied to the verified MLB active roster',
                lineupSource: 'Usual ' + LINEUP_USAGE_SEASON + ' batting order, current roster',
                badge: 'Usual ' + LINEUP_USAGE_SEASON + ' order, current roster'
            },
            roster: {
                source: 'Active roster fallback (no set batting order) from verified MLB active roster endpoint',
                lineupSource: null,
                badge: 'Active roster fallback (not a set batting order)'
            }
        };
        var labels = LINEUP_LABELS[lineupStatus] || LINEUP_LABELS.roster;
        // Final cross-list dedupe (June 4, 2026): a two-way player (e.g. Ohtani,
        // position TWP, which the pitcher regex matches via /P$/) can land in BOTH
        // the ordered lineup and the pitcher list — keep the first (lineup) entry.
        var mergedSeen = {};
        var mergedPlayers = hitters.concat(pitchers).filter(function (player) {
            var key = normalizeName(player.name);
            if (mergedSeen[key]) return false;
            mergedSeen[key] = true;
            return true;
        });
        return validatedRosterForTeam(team, {
            teamId: String(expectedId || ''),
            count: mergedPlayers.length,
            relievers: pitchers.length,
            players: mergedPlayers,
            summary: players.length + ' MLB active roster players',
            source: labels.source,
            lineupSource: labels.lineupSource,
            lineupStatus: lineupStatus,
            lineupBadge: labels.badge,
            lineupConfirmed: lineupConfirmed,
            // LINEUP_INTEGRITY_20260722 - hierarchy step 6: freshness + provenance.
            rosterFeed: 'MLB Stats API /teams/' + expectedId + '/roster?rosterType=active',
            rosterFetchedAt: Date.now(),
            lineupFeed: lineupStatus === 'confirmed' || lineupStatus === 'posted'
                ? 'MLB Stats API /schedule?hydrate=lineups (today)'
                : (lineupStatus === 'projected' ? 'MLB Stats API box scores, roster moves and probable starter, run through the lineup model' : lineupStatus === 'recent' ? 'MLB Stats API game feed/live boxscore starters (battingOrder N00)'
                    : (lineupStatus === 'usual' ? 'Every ' + LINEUP_USAGE_SEASON + ' MLB box score (most used order and positions)' : 'none - active roster order')),
            lineupFetchedAt: (recentLineup && recentLineup.fetchedAt) || Date.now(),
            lineupSourceGamePk: (recentLineup && recentLineup.sourceGamePk) || (recentLineup && recentLineup.gamePk) || null,
            lineupSourceGameDate: (recentLineup && recentLineup.sourceGameDate) || null,
            lineupRemovals: lineupRemovals,
            lineupBackfills: lineupBackfills,
            substitutesRejected: (recentLineup && recentLineup.substitutesRejected) || [],
            injuredCount: ((state.liveContext.teamInjured && state.liveContext.teamInjured[team && team.abbreviation]) || []).length,
            injuryListFailed: !!(team && state.liveContext.injuryFetchFailed && state.liveContext.injuryFetchFailed[team.abbreviation])
        });
    }
    function mlbDateString(date) {
        return date.toISOString().slice(0, 10);
    }
    // POSTSEASON_MODE_20261001: the most recent lineup in October is the playoff
    // lineup from the previous game, not the last regular season one. During the
    // regular season no F/D/L/W games exist, so the result is unchanged.
    var RECENT_LINEUP_GAME_TYPES = 'R,F,D,L,W';
    function recentLineupUrl(team) {
        var teamId = team && MLB_TEAM_IDS[team.abbreviation];
        if (!teamId) return '';
        var end = new Date();
        var start = new Date();
        start.setDate(start.getDate() - 21);
        return 'https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=' + teamId + '&startDate=' + mlbDateString(start) + '&endDate=' + mlbDateString(end) + '&gameType=' + RECENT_LINEUP_GAME_TYPES + '&_=' + encodeURIComponent(UI_BUILD);
    }
    function teamSideInGame(game, team) {
        // Handles BOTH statsapi shapes: schedule games (teams.home.team.id) and
        // live-feed gameData (teams.home.id). The old schedule-only read returned
        // '' for live feeds, which silently killed the recent-game batting order
        // and dropped every non-posted team to the unordered roster fallback.
        var teamId = String(MLB_TEAM_IDS[team && team.abbreviation] || '');
        function sideId(s) {
            var t = game && game.teams && game.teams[s];
            if (!t) return '';
            if (t.team && t.team.id != null) return String(t.team.id);
            if (t.id != null) return String(t.id);
            return '';
        }
        if (sideId('home') === teamId) return 'home';
        if (sideId('away') === teamId) return 'away';
        return '';
    }
    function latestFinalGames(data, team) {
        var games = [];
        (Array.isArray(data && data.dates) ? data.dates : []).forEach(function (date) {
            (Array.isArray(date && date.games) ? date.games : []).forEach(function (game) {
                if (teamSideInGame(game, team) && game.status && game.status.abstractGameState === 'Final') games.push(game);
            });
        });
        games.sort(function (a, b) { return new Date(b.gameDate || b.officialDate || 0).getTime() - new Date(a.gameDate || a.officialDate || 0).getTime(); });
        return games;
    }
    function latestFinalGame(data, team) {
        return latestFinalGames(data, team)[0] || null;
    }
    // LINEUP_INTEGRITY_20260722: a batting-order slot's position can be a
    // non-defensive in-game role (PH pinch hitter, PR pinch runner). Never let
    // those reach the lineup as a fielding assignment - fall back to the
    // player's own primary position, then DH.
    var DEFENSIVE_POSITIONS = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
    var NON_DEFENSIVE_ROLE = /^(PH|PR|SUB)$/i;
    function isDefensivePosition(pos) {
        return DEFENSIVE_POSITIONS.indexOf(String(pos || '').toUpperCase()) !== -1;
    }
    function playerFromBoxscore(boxTeam, feed, id) {
        var key = 'ID' + id;
        var row = boxTeam && boxTeam.players && boxTeam.players[key] || null;
        var gamePlayer = feed && feed.gameData && feed.gameData.players && feed.gameData.players[key] || null;
        var person = row && row.person || gamePlayer || {};
        var primary = person.primaryPosition || (gamePlayer && gamePlayer.primaryPosition) || {};
        // allPositions[0] is where he started; row.position is where he ended the game,
        // which put two center fielders in one lineup (Cleveland, 11/05).
        var position = row && row.allPositions && row.allPositions[0] || row && row.position || primary || {};
        var abbr = position.abbreviation || position.name || '';
        if (!abbr || NON_DEFENSIVE_ROLE.test(abbr)) abbr = primary.abbreviation || primary.name || abbr;
        return {
            name: person.fullName || person.nameFirstLast || person.boxscoreName || '',
            position: abbr,
            teamId: ''
        };
    }
    // LINEUP_INTEGRITY_20260722 (ROOT CAUSE FIX): boxscore.teams[side].battingOrder
    // is the END-OF-GAME occupant of each slot, NOT the player who started there.
    // Every pinch hitter / pinch runner / defensive replacement overwrites the real
    // starter, which is why bench players and PR/PH roles were showing up in
    // projected lineups (verified 2026-07-22: 21/30 teams, 34 bad slots, e.g.
    // SF slot 6 "Grant McCray (PR)" instead of Jung Hoo Lee).
    // The authoritative starter for slot N is the player whose OWN battingOrder
    // field is exactly N*100 (substitutes get N01, N02, ...).
    function startersBySlotFromBoxscore(boxTeam) {
        var bySlot = {};
        var players = boxTeam && boxTeam.players || {};
        Object.keys(players).forEach(function (key) {
            var p = players[key];
            var bo = Number(p && p.battingOrder || 0);
            if (!bo || bo % 100 !== 0) return;
            var slot = bo / 100;
            if (slot < 1 || slot > 9) return;
            if (bySlot[slot] == null) bySlot[slot] = p.person && p.person.id || null;
        });
        return bySlot;
    }
    function collectRecentStartingLineup(feed, team, gameMeta) {
        var side = teamSideInGame(feed && feed.gameData, team);
        var boxTeam = side && feed && feed.liveData && feed.liveData.boxscore && feed.liveData.boxscore.teams && feed.liveData.boxscore.teams[side];
        if (!boxTeam) return null;
        var order = Array.isArray(boxTeam.battingOrder) ? boxTeam.battingOrder : [];
        var starters = startersBySlotFromBoxscore(boxTeam);
        var teamId = String(MLB_TEAM_IDS[team && team.abbreviation] || '');
        var usedIds = {};
        var players = [];
        var substitutesRejected = [];
        for (var slot = 1; slot <= 9; slot += 1) {
            // Prefer the true starter; only fall back to the end-of-game occupant
            // when this game's feed has no %100 batting-order entry for the slot.
            var id = starters[slot] != null ? starters[slot] : order[slot - 1];
            if (!id || usedIds[String(id)]) continue;
            var endOfGameId = order[slot - 1];
            if (starters[slot] != null && endOfGameId && String(endOfGameId) !== String(starters[slot])) {
                var subbed = playerFromBoxscore(boxTeam, feed, endOfGameId);
                if (subbed.name) substitutesRejected.push({ slot: slot, name: subbed.name });
            }
            var player = playerFromBoxscore(boxTeam, feed, id);
            if (!player.name) continue;
            player.teamId = teamId;
            player.battingOrder = slot * 100;
            player.mlbId = id || null;
            if (!playerBelongsToTeam(player, team)) continue;
            usedIds[String(id)] = true;
            players.push(player);
        }
        if (players.length < 9) return null;
        return {
            players: players,
            source: 'Most recent game starting lineup (projected)',
            confirmed: false,
            lineupStatus: 'recent',
            sourceGamePk: gameMeta && gameMeta.gamePk || null,
            sourceGameDate: gameMeta && gameMeta.officialDate || null,
            fetchedAt: Date.now(),
            substitutesRejected: substitutesRejected
        };
    }
    // MLB_PROJECTED_LINEUP_20261209: when MLB has not posted today's lineup, the best guess is a
    // model built from the club's own season of starts, roster moves and the opposing starter's
    // hand (scripts/build_mlb_projected_lineups.js, refreshed by the daily workflow). The file is
    // keyed teamId|date|gameNumber. The result still goes through the same active roster and
    // injured list checks as any carried forward lineup, so a man who is out is replaced.
    var PROJECTED_LINEUPS_URL = '/static/data/mlb-projected-lineups.json';
    var PROJECTED_LINEUPS_MAX_AGE_MS = 40 * 3600000;
    var projectedLineupsPromise = null;
    function fetchProjectedLineups() {
        if (!projectedLineupsPromise) {
            projectedLineupsPromise = fetchJson(PROJECTED_LINEUPS_URL + '?_=' + encodeURIComponent(UI_BUILD), { cache: 'no-store' }).then(function (t) {
                return t && t.lineups ? t : null;
            }).catch(function () { projectedLineupsPromise = null; return null; });
        }
        return projectedLineupsPromise;
    }
    function projectedLineupForTeam(games, team) {
        var found = todaysGameForTeam(games, team);
        var teamId = team && MLB_TEAM_IDS[team.abbreviation];
        if (!found || !teamId) return Promise.resolve(null);
        var g = found.game;
        var key = teamId + '|' + (g.officialDate || todayIsoLocal()) + '|' + (g.gameNumber || 1);
        return Promise.all([fetchProjectedLineups(), fetchLineupUsage()]).then(function (res) {
            var table = res[0];
            var nine = table && table.lineups && table.lineups[key];
            if (!Array.isArray(nine) || nine.length !== 9) return null;
            var made = Date.parse(table.generated);
            if (!(made > 0) || Date.now() - made > PROJECTED_LINEUPS_MAX_AGE_MS) return null;
            var seen = {};
            for (var i = 0; i < 9; i += 1) { if (!nine[i] || !nine[i].id || seen[nine[i].id]) return null; seen[nine[i].id] = true; }
            var pool = nine.map(function (x) { return { name: x.n || '', mlbId: x.id, position: x.pos || '' }; });
            var usage = res[1];
            var fielded = assignFieldableNine(pool, function (p) { return usage && usage.players ? usage.players[String(p.mlbId)] || null : null; });
            var byId = {};
            (fielded || pool).forEach(function (p) { byId[p.mlbId] = p; });
            return {
                players: pool.map(function (p, idx) {
                    var f = byId[p.mlbId] || p;
                    return { name: p.name, mlbId: p.mlbId, position: f.position || 'DH', battingOrder: (idx + 1) * 100, teamId: String(teamId) };
                }),
                source: 'Projected nine from the club\'s season starts, roster moves and the opposing starter',
                confirmed: false,
                lineupStatus: 'projected',
                sourceGameDate: g.officialDate || null,
                fetchedAt: Date.now(),
                substitutesRejected: []
            };
        }).catch(function () { return null; });
    }
    function fetchRecentStartingLineup(team) {
        return fetchTodaysSchedule().then(function (sched) {
            var todays = todaysLineupForTeam(sched.games, team);
            if (todays && Array.isArray(todays.players) && todays.players.length >= 9) return todays;
            return projectedLineupForTeam(sched.games, team).then(function (projected) {
            if (projected) return projected;
            var url = recentLineupUrl(team);
            if (!url) return null;
            // LINEUP_INTEGRITY_20260722 - hierarchy step 2: the most recent VALID
            // starting lineup. The schedule feed sometimes reports a game that has
            // NOT been played yet as abstractGameState 'Final' (its live feed is
            // still 'Preview' with an empty boxscore). Taking only the single
            // newest "Final" game therefore silently produced NO lineup at all and
            // dropped the team to the unordered active-roster fallback (observed
            // 2026-07-22 for BAL, BOS, NYY, PIT). So walk back through recent
            // finals and keep the first one that actually yields nine starters.
            return fetchJson(url, { cache: 'no-store' }).then(function (schedule) {
                var games = latestFinalGames(schedule, team).filter(function (g) { return g && g.link; }).slice(0, MAX_LINEUP_LOOKBACK_GAMES);
                if (!games.length) return null;
                function tryGame(index) {
                    if (index >= games.length) return Promise.resolve(null);
                    var game = games[index];
                    var feedUrl = /^https?:\/\//.test(game.link) ? game.link : 'https://statsapi.mlb.com' + game.link;
                    return fetchJson(feedUrl, { cache: 'no-store' }).then(function (feed) {
                        var lineup = collectRecentStartingLineup(feed, team, game);
                        return lineup || tryGame(index + 1);
                    }).catch(function () { return tryGame(index + 1); });
                }
                return tryGame(0);
            });
            });
        }).catch(function () {
            return null;
        });
    }
    function teamRosterUrl(team) {
        var teamId = team && MLB_TEAM_IDS[team.abbreviation];
        return teamId ? 'https://statsapi.mlb.com/api/v1/teams/' + teamId + '/roster?rosterType=active&_=' + encodeURIComponent(UI_BUILD) : '';
    }
    function rosterSourceForTeam(team) {
        return {
            teamId: team && MLB_TEAM_IDS[team.abbreviation] || null,
            url: teamRosterUrl(team),
            lineupUrl: recentLineupUrl(team),
            source: 'MLB Stats API active roster',
            cache: 'no-store plus UI build cache-buster',
            minimumBatters: MIN_CURRENT_ROSTER_BATTERS,
            minimumPitchers: MIN_CURRENT_ROSTER_PITCHERS
        };
    }
    function prefetchPlayerStatsForRoster(roster) {
        // Returns a promise that settles when every stat fetch lands, so
        // callers can re-render with REAL season numbers instead of leaving
        // baseline profile values on screen (REAL_ERA_LABELS_20260606).
        if (!roster) return Promise.resolve(null);
        var jobs = [];
        var players = Array.isArray(roster.players) ? roster.players : [];
        // STARTER_POOL_ALL_ARMS_20261105: this used to stop at the first 14 pitchers of a
        // first-name sort. An offseason roster carries 19 to 24, so Yamamoto, Gilbert and
        // Wheeler had no line, never counted as starters and fell out of the dropdown.
        var pitchers = players.filter(function (p) {
            return p && p.mlbId && /^(P|SP|RP|CP)$|Relief|Pitcher/i.test(String(p.position || ''));
        });
        var hittersToLoad = players.slice(0, 9).filter(function (p) { return p && p.mlbId; });
        var probableId = roster.todayProbableStarter && roster.todayProbableStarter.id;
        // ROSTER_STATS_BATCH_20261105: one request for every line below. Anything it did
        // not fill (a failed call) falls through to the per player fetchers, which return
        // from cache for whatever it did fill.
        return fetchRosterStatsBatch(hittersToLoad.map(function (p) { return p.mlbId; }),
            pitchers.map(function (p) { return p.mlbId; }).concat(probableId ? [probableId] : [])).then(function () {
        if (roster.todayProbableStarter && roster.todayProbableStarter.id) {
            jobs.push(fetchPlayerSeasonStats(roster.todayProbableStarter.id, 'pitching'));
            jobs.push(fetchPlayerProfile(roster.todayProbableStarter.id));
        }
        hittersToLoad.forEach(function (p) {
            jobs.push(fetchPlayerSeasonStats(p.mlbId, 'hitting'));
            jobs.push(fetchPlayerSplits(p.mlbId, 'hitting'));
        });
        // MARCEL_PRIOR_20261101: last season's lines for the same players, one request.
        var priorIds = players.slice(0, 9).concat(pitchers).map(function (p) { return p && p.mlbId; }).filter(Boolean);
        if (roster.todayProbableStarter && roster.todayProbableStarter.id) priorIds.push(roster.todayProbableStarter.id);
        jobs.push(fetchPriorSeasonLines(priorIds));
        jobs.push(fetchRateFeed());
        pitchers.forEach(function (p) {
            jobs.push(fetchPlayerSeasonStats(p.mlbId, 'pitching'));
            // RELIEVER_HAND_20260623: load each bullpen arm's profile so pitchHandOf()
            // returns a real throw hand (previously only the probable starter's profile
            // was fetched, leaving reliever handedness null/undisplayed).
            jobs.push(fetchPlayerProfile(p.mlbId));
        });
        return Promise.all(jobs);
        });
    }
    function refreshPitcherSelectsFromState() {
        try {
            var awayTeam = findTeamInPool(state.awayTeamId, state.awayPool);
            var homeTeam = findTeamInPool(state.homeTeamId, state.homePool);
            if (awayTeam) renderPitcherOptions('away', awayTeam, state.activeLiveContext);
            if (homeTeam) renderPitcherOptions('home', homeTeam, state.activeLiveContext);
        } catch (e) { /* render best-effort; stale labels are non-fatal */ }
    }
    function teamLiveBullpenFactor(team) {
        if (!team || team.era !== 'current') return null;
        var roster = state.liveContext.teamRosters && state.liveContext.teamRosters[team.abbreviation];
        if (!roster || !Array.isArray(roster.players)) return null;
        var pitchers = roster.players.filter(function (p) {
            return p && p.mlbId && /^(P|SP|RP|CP)$|Relief|Pitcher/i.test(String(p.position || ''));
        });
        var relievers = pitchers.map(function (p) {
            var s = cachedPlayerStat(p.mlbId, 'pitching');
            if (!s) return null;
            var gs = Number(s.gamesStarted || 0);
            var g = Number(s.gamesPlayed || 0);
            var era = Number(s.era);
            if (!Number.isFinite(era) || era <= 0 || era >= 30) return null;
            var ip = ipStringToDecimal(s.inningsPitched);
            if (!Number.isFinite(ip) || ip < 5) return null;
            if (gs >= 4 || (g && gs / g >= 0.5)) return null;
            var so = Number(s.strikeOuts || 0);
            var bb = Number(s.baseOnBalls || 0);
            var hr = Number(s.homeRuns || 0);
            return {
                name: p.name,
                era: era,
                ip: ip,
                k9: ip > 0 ? (so / ip) * 9 : null,
                bb9: ip > 0 ? (bb / ip) * 9 : null,
                hr9: ip > 0 ? (hr / ip) * 9 : null
            };
        }).filter(Boolean);
        if (relievers.length < 4) return null;
        var ipTotal = relievers.reduce(function (sum, r) { return sum + r.ip; }, 0);
        if (ipTotal <= 0) return null;
        function ipWeightedMean(field) {
            var sum = 0;
            var weight = 0;
            relievers.forEach(function (r) {
                if (Number.isFinite(r[field])) {
                    sum += r[field] * r.ip;
                    weight += r.ip;
                }
            });
            return weight > 0 ? sum / weight : null;
        }
        var meanEra = ipWeightedMean('era');
        var meanK9 = ipWeightedMean('k9');
        var meanBb9 = ipWeightedMean('bb9');
        var meanHr9 = ipWeightedMean('hr9');
        return {
            meanEra: meanEra,
            meanK9: meanK9,
            meanBb9: meanBb9,
            meanHr9: meanHr9,
            sampleSize: relievers.length,
            adjustment: clamp((4.10 - meanEra) * 0.12, -0.35, 0.35)
        };
    }
    function fetchTeamRoster(team) {
        if (!team || team.era !== 'current') return Promise.resolve(null);
        state.liveContext.teamRosters = state.liveContext.teamRosters || {};
        var cachedRoster = state.liveContext.teamRosters[team.abbreviation];
        // A today posted/confirmed lineup is final for the session (the verified-good
        // path — keep caching it unchanged). A pre-game FALLBACK ("recent" last-game
        // order or active-roster) is only cached briefly, so once MLB posts today's
        // lineup a later Run picks it up instead of showing the old lineup forever.
        // LINEUP_INTEGRITY_20260722: a cached lineup is also dropped when today's
        // transaction list changes (a call-up/option/IL move/trade made mid-day),
        // and a confirmed lineup is no longer cached forever - it re-validates
        // against the active roster at least every TRANSACTIONS_TTL_MS.
        if (cachedRoster && cachedRoster.uiBuild === UI_BUILD && cachedRoster.txnSignature === transactionSignature(team)) {
            var isTodayLineup = cachedRoster.lineupStatus === 'confirmed' || cachedRoster.lineupStatus === 'posted';
            var age = Date.now() - (cachedRoster.fetchedAt || 0);
            if (age < (isTodayLineup ? TRANSACTIONS_TTL_MS : TODAY_SCHEDULE_TTL_MS)) return Promise.resolve(cachedRoster);
        }
        var url = teamRosterUrl(team);
        if (!url) return Promise.resolve(null);
        // LINEUP_INTEGRITY_20260722: the injured list and today's transactions must
        // land BEFORE the lineup is assembled - they are inputs to the validation
        // stage, not after-the-fact decoration (they used to be fired afterwards,
        // so the first build of every lineup ran with an empty IL).
        return Promise.all([
            fetchJson(url, { cache: 'no-store' }),
            fetchInjuredRoster(team).then(function () { return fetchRecentStartingLineup(team); }).then(function (lineup) {
                // LINEUP_USAGE_20261105: the table is only needed when no real lineup came back.
                return lineup || fetchLineupUsage().then(function () { return null; });
            }),
            fetchTodaysSchedule(),
            fetchTodaysTransactions(team),
            fetchUpcomingSchedule()
        ]).then(function (results) {
            var roster = collectMlbTeamRoster(results[0], team, results[1]);
            var probable = results[2] ? todaysProbableStarterForTeam(results[2].games, team) : null;
            var hasGameToday = !!(results[2] && todaysGameForTeam(results[2].games, team));
            if (roster) {
                roster.uiBuild = UI_BUILD;
                roster.fetchedAt = Date.now();
                roster.todayProbableStarter = probable || null;
                roster.nextProbableStarter = (!probable && !hasGameToday && results[4]) ? nextProbableStarterForTeam(results[4], team) : null;
                roster.todayTransactions = results[3] || [];
                roster.txnSignature = transactionSignature(team);
            }
            state.liveContext.teamRosters[team.abbreviation] = roster;
            // Wait for the real season stats so the simulation and the pitcher
            // dropdowns use verified numbers, then upgrade any labels already
            // rendered with baseline profiles (REAL_ERA_LABELS_20260606).
            return prefetchPlayerStatsForRoster(roster).catch(function () { return null; }).then(function () {
                refreshPitcherSelectsFromState();
                return roster;
            });
        }).catch(function () {
            state.liveContext.teamRosters[team.abbreviation] = null;
            return null;
        });
    }
    function rostersForTeams(away, home, context) {
        var rosters = {};
        if (context && context.extraContext && context.extraContext.rosters) {
            if (away && away.era !== 'current') rosters.away = context.extraContext.rosters.away;
            if (home && home.era !== 'current') rosters.home = context.extraContext.rosters.home;
        }
        rosters.away = validatedRosterForTeam(away, rosters.away);
        rosters.home = validatedRosterForTeam(home, rosters.home);
        state.liveContext.teamRosters = state.liveContext.teamRosters || {};
        if (!rosters.away && away && away.era === 'current') rosters.away = validatedRosterForTeam(away, state.liveContext.teamRosters[away.abbreviation]);
        if (!rosters.home && home && home.era === 'current') rosters.home = validatedRosterForTeam(home, state.liveContext.teamRosters[home.abbreviation]);
        return rosters.away || rosters.home ? rosters : null;
    }
    function ensureRostersForTeams(away, home) {
        return Promise.all([fetchTeamRoster(away), fetchTeamRoster(home)]);
    }

    function poolTeams(pool) { return state.teams[pool] || []; }
    function activeTeams() { return poolTeams(state.awayPool).concat(poolTeams(state.homePool)); }
    function findTeamInPool(id, pool) { return poolTeams(pool).filter(function (team) { return team.id === id; })[0] || null; }
    function findTeam(id) {
        return poolTeams('current').concat(poolTeams('historical')).filter(function (team) { return team.id === id; })[0] || null;
    }
    function eraLabel(team) {
        if (!team) return 'Select team';
        return team.era === 'historical' ? 'Classic ' + team.season : 'Current MLB';
    }
    function teamMeta(team) {
        if (!team) return 'No team selected';
        if (team.era === 'historical') return [team.abbreviation, team.season, 'Historical'].join(' / ');
        var base = [team.abbreviation, team.league, team.division].join(' / ');
        var roster = state.liveContext && state.liveContext.teamRosters && state.liveContext.teamRosters[team.abbreviation];
        if (roster && roster.lineupConfirmed) return base + " - Today's confirmed lineup";
        if (roster && roster.lineupSource) return base + ' - ' + roster.lineupSource;
        return base;
    }
    function teamColors(team) {
        return team && TEAM_COLORS[team.abbreviation] || ['#2dd4bf', '#60a5fa'];
    }
    function teamLogoUrl(team) {
        if (!team || team.era !== 'current' || !ESPN_TEAM_LOGO_SLUGS[team.abbreviation]) return '';
        return 'https://a.espncdn.com/i/teamlogos/mlb/500/' + ESPN_TEAM_LOGO_SLUGS[team.abbreviation] + '.png';
    }
    function logoMarkup(team, sizeClass) {
        var abbreviation = team ? team.abbreviation : 'MLB';
        var colors = teamColors(team);
        var url = teamLogoUrl(team);
        var fallbackStyle = 'background: linear-gradient(135deg, ' + colors[0] + ', ' + colors[1] + ');';
        var fallback = '<span class="team-logo-fallback" style="' + escapeAttr(fallbackStyle) + '">' + escapeHtml(abbreviation) + '</span>';
        if (!url) return '<span class="team-logo-mark ' + sizeClass + '">' + fallback + '</span>';
        return "<span class=\"team-logo-mark " + sizeClass + "\"><img src=\"" + escapeAttr(url) + "\" alt=\"" + escapeAttr((team ? team.name : 'MLB') + " logo") + "\" loading=\"lazy\" onerror=\"this.style.display='none';this.nextElementSibling.style.display='grid';\"><span class=\"team-logo-fallback image-fallback\" style=\"" + escapeAttr(fallbackStyle) + "\">" + escapeHtml(abbreviation) + "</span></span>";
    }
    function renderTeamIdentity(id, team, label) {
        var el = byId(id);
        if (!el) return;
        if (!team) {
            el.innerHTML = '<div class="team-logo-mark picker-logo"><span class="team-logo-fallback">MLB</span></div><div><strong>' + escapeHtml(label || 'Select team') + '</strong><span>Choose a team to load starters</span></div>';
            return;
        }
        el.innerHTML = logoMarkup(team, 'picker-logo') + '<div><strong>' + escapeHtml(team.name) + '</strong><span>' + escapeHtml(teamMeta(team)) + '</span></div>';
    }
    function setLogo(id, team, sizeClass) {
        var el = byId(id);
        if (el) el.innerHTML = logoMarkup(team, sizeClass || 'small-logo');
    }
    function applyAccent(id, team) {
        var el = byId(id);
        if (!el || !team) return;
        var colors = teamColors(team);
        el.style.setProperty('--team-primary', colors[0]);
        el.style.setProperty('--team-secondary', colors[1]);
    }
    // BOXSCORE_COLORS_20260929: one readable team accent for the white box score.
    // A few clubs lead with a pale primary (CWS silver, MIL gold, SD/PIT gold), which
    // disappears on white, so those fall back to their dark secondary.
    function boxAccentColor(team) {
        var colors = teamColors(team);
        function lum(hex) {
            var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
            if (!m) return 1;
            var n = parseInt(m[1], 16);
            return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
        }
        return lum(colors[0]) > 0.55 && lum(colors[1]) < lum(colors[0]) ? colors[1] : colors[0];
    }
    function boxTeamAttrs(team) {
        if (!team) return '';
        return ' data-team="' + escapeAttr(team.abbreviation || '') + '" style="' + escapeAttr('--team-accent: ' + boxAccentColor(team)) + '"';
    }
    function pitcherId(side, slug) { return side + '-pitcher-' + slug; }
    function slugify(value) { return normalizeName(value).slice(0, 40) || 'starter'; }
    function currentPitchersForTeam(team, side, context) {
        var liveStarter = context && context.espnGame ? (side === 'away' ? context.espnGame.awayStarter : context.espnGame.homeStarter) : null;
        var options = [];
        var addedNames = {};
        function addOption(opt) {
            var key = normalizeName(opt.name);
            if (!key || addedNames[key]) return;
            addedNames[key] = true;
            options.push(opt);
        }
        var verifiedRoster = validatedRosterForTeam(team, state.liveContext.teamRosters && state.liveContext.teamRosters[team.abbreviation]);
        var verifiedPitchers = verifiedRoster ? verifiedRoster.players.filter(function (player) {
            return /^(P|SP|RP|CP)$|Relief|Pitcher/i.test(String(player.position || ''));
        }) : [];
        var curatedPitchers = CURRENT_PITCHERS[team.abbreviation] || [];
        function curatedMatch(name) {
            return curatedPitchers.filter(function (row) { return normalizeName(row[1]) === normalizeName(name); })[0] || null;
        }
        var todayProbable = state.liveContext.teamRosters && state.liveContext.teamRosters[team.abbreviation] && state.liveContext.teamRosters[team.abbreviation].todayProbableStarter;
        if (todayProbable && todayProbable.name) {
            var pitchStat = cachedPlayerStat(todayProbable.id, 'pitching');
            var realEra = pitchStat ? Number(pitchStat.era) : null;
            var todayRates = pitcherRealRates(Number.isFinite(realEra) ? pitchStat : null);
            addOption({
                id: pitcherId(side, 'today-' + slugify(todayProbable.name)),
                name: todayProbable.name,
                quality: pitcherQualityFor(todayProbable.id, realEra),
                era: Number.isFinite(realEra) ? realEra : null,
                whip: todayRates.whip,
                kbbPct: todayRates.kbbPct,
                source: "Today's MLB probable starter",
                verified: true,
                confirmed: true,
                mlbId: todayProbable.id || null,
                note: pitchStat
                    ? ('Real ' + seasonYear() + ' season' + (Number.isFinite(realEra) ? ' ERA ' + realEra.toFixed(2) : '') + (pitchStat.whip ? ', WHIP ' + pitchStat.whip : '') + ', ' + (pitchStat.wins || 0) + '-' + (pitchStat.losses || 0))
                    : "Today's MLB probable starter from the official schedule"
            });
        }
        var nextProbable = !todayProbable && state.liveContext.teamRosters && state.liveContext.teamRosters[team.abbreviation] && state.liveContext.teamRosters[team.abbreviation].nextProbableStarter;
        if (nextProbable && nextProbable.name && verifiedPitchers.filter(function (player) { return normalizeName(player.name) === normalizeName(nextProbable.name); }).length) {
            var nStat = cachedPlayerStat(nextProbable.id, 'pitching');
            var nEra = nStat ? Number(nStat.era) : null;
            var nRates = pitcherRealRates(Number.isFinite(nEra) ? nStat : null);
            addOption({
                id: pitcherId(side, 'next-' + slugify(nextProbable.name)),
                name: nextProbable.name,
                quality: pitcherQualityFor(nextProbable.id, nEra),
                era: Number.isFinite(nEra) ? nEra : null,
                whip: nRates.whip,
                kbbPct: nRates.kbbPct,
                source: 'Next scheduled MLB probable starter' + (nextProbable.date ? ' (' + nextProbable.date + ')' : ''),
                verified: true,
                mlbId: nextProbable.id || null,
                note: nStat
                    ? ('Real ' + seasonYear() + ' season' + (Number.isFinite(nEra) ? ' ERA ' + nEra.toFixed(2) : '') + (nStat.whip ? ', WHIP ' + nStat.whip : '') + ', ' + (nStat.wins || 0) + '-' + (nStat.losses || 0))
                    : 'Next scheduled MLB probable starter from the official schedule'
            });
        }
        if (liveStarter && liveStarter.name && verifiedPitchers.filter(function (player) { return normalizeName(player.name) === normalizeName(liveStarter.name); }).length) {
            addOption({
                id: pitcherId(side, 'live-' + slugify(liveStarter.name)),
                name: liveStarter.name,
                quality: 104 + clamp((4.2 - (Number.isFinite(liveStarter.era) ? liveStarter.era : 4.2)) * 8, -12, 16),
                era: Number.isFinite(liveStarter.era) ? liveStarter.era : null,
                source: 'Verified ESPN probable starter',
                verified: true,
                note: liveStarter.record || 'Listed by ESPN as probable'
            });
        }
        var rosterRows = verifiedPitchers.filter(function (player) {
            return !addedNames[normalizeName(player.name)];
        }).sort(function (a, b) {
            // ROTATION_FROM_STARTS_20261101: the club's real starters first, by
            // starts made this season (the static list only breaks ties and covers
            // pitchers with no cached line), so a curated arm who has left the
            // rotation is not the default ahead of the men actually starting.
            var aSt = a.mlbId ? cachedPlayerStat(a.mlbId, 'pitching') : null, bSt = b.mlbId ? cachedPlayerStat(b.mlbId, 'pitching') : null;
            var aGs = aSt ? Number(aSt.gamesStarted || 0) : 0, bGs = bSt ? Number(bSt.gamesStarted || 0) : 0;
            if ((aGs >= 5 || bGs >= 5) && aGs !== bGs) return bGs - aGs;
            var aCurated = curatedMatch(a.name);
            var bCurated = curatedMatch(b.name);
            if (aCurated && bCurated) return curatedPitchers.indexOf(aCurated) - curatedPitchers.indexOf(bCurated);
            if (aCurated) return -1;
            if (bCurated) return 1;
            return 0;
        });
        if (!rosterRows.length && !options.length && curatedPitchers.length) {
            // ROSTER_WARNING_ACCURACY_20260827: say which of the two this is.
            //
            // This branch fires whenever there are no roster rows to build a
            // dropdown from, and it used to report every case as "live
            // active-roster feed unavailable". That is only true for one of them.
            // Rosters are fetched when a simulation runs, not on page load, so a
            // visitor who has not run one yet -- which on this page is every
            // logged-out visitor, because the run is behind the signup gate --
            // saw a console warning claiming the MLB feed was down while it was
            // simply not being asked for. Verified 27 Aug 2026 in production: the
            // page logs the warning on load, and the same session then fetches
            // every roster at HTTP 200 and loads 26 real players per club the
            // moment a simulation runs.
            //
            // teamRosters distinguishes the two exactly: no entry means never
            // attempted, an explicit null means attempted and failed.
            var rosterMap = state.liveContext && state.liveContext.teamRosters;
            var abbrKey = team && team.abbreviation;
            var attempted = !!(rosterMap && abbrKey && Object.prototype.hasOwnProperty.call(rosterMap, abbrKey));
            var reallyFailed = attempted && !(rosterMap && rosterMap[abbrKey]);
            try {
                if (reallyFailed) {
                    console.warn('[mlb-simulator] EMERGENCY FALLBACK: the live active-roster feed FAILED for '
                        + abbrKey + '; showing static emergency pitcher profiles (regenerated 2026-12-15, may be outdated).');
                } else {
                    console.info('[mlb-simulator] Rosters for ' + abbrKey + ' have not been loaded yet - they are '
                        + 'fetched when a simulation runs. Showing static pitcher profiles until then; this is not a feed failure.');
                }
            } catch (e) {}
            state.usedEmergencyPitcherFallback = state.usedEmergencyPitcherFallback || {};
            if (team) state.usedEmergencyPitcherFallback[team.abbreviation] = true;
            return curatedPitchers.map(function (row) {
                return {
                    id: pitcherId(side, team.id + '-' + row[0]),
                    name: row[1],
                    quality: row[2],
                    era: row[3],
                    eraVerified: false,
                    source: 'Emergency fallback profile (live roster unavailable)',
                    verified: false,
                    emergencyFallback: true,
                    note: 'EMERGENCY fallback: the live MLB active-roster feed did not load, so this is a static profile (regenerated 2026-12-15) and may be outdated. Not confirmed current.'
                };
            });
        }
        if (!rosterRows.length && !options.length) return [];
        // FULL_ROTATION_DROPDOWN_20260629: include every pitcher who has actually started
        // a game this season (not a hard top-3/5 cap), so any real probable starter is
        // selectable. Falls back to the top roster arms when season stats have not loaded.
        var starterRows = rosterRows.filter(function (player) {
            var st = player.mlbId ? cachedPlayerStat(player.mlbId, 'pitching') : null;
            return st && Number(st.gamesStarted || 0) >= 1;
        });
        var minShow = options.length >= 2 ? 3 : (options.length === 1 ? 4 : 5);
        var rowsToShow = (starterRows.length >= minShow ? starterRows : rosterRows).slice(0, 10);
        rowsToShow.forEach(function (player) {
            var row = curatedMatch(player.name);
            var stat = player.mlbId ? cachedPlayerStat(player.mlbId, 'pitching') : null;
            var realEra = stat ? Number(stat.era) : null;
            var hasReal = Number.isFinite(realEra);
            var rosterRates = pitcherRealRates(hasReal ? stat : null);
            addOption({
                id: pitcherId(side, team.id + '-' + slugify(player.name)),
                name: player.name,
                quality: hasReal ? pitcherQualityFor(player.mlbId, realEra) : (row ? row[2] : 100),
                era: hasReal ? realEra : (row ? row[3] : null),
                whip: rosterRates.whip,
                kbbPct: rosterRates.kbbPct,
                eraVerified: hasReal,
                source: hasReal ? (verifiedRoster.source + ' plus real ' + seasonYear() + ' season pitching stats') : verifiedRoster.source,
                verified: true,
                mlbId: player.mlbId || null,
                note: hasReal
                    ? ('Real ' + seasonYear() + ' season ERA ' + realEra.toFixed(2) + (stat.whip ? ', WHIP ' + stat.whip : '') + ', ' + (stat.wins || 0) + '-' + (stat.losses || 0))
                    : 'Verified on the selected team active roster'
            });
        });
        return options;
    }
    function historicalPitchersForTeam(team, side) {
        var rows = HISTORICAL_PITCHERS[team.id] || [];
        rows = rows.slice();
        return rows.map(function (row) {
            return {
                id: pitcherId(side, team.id + '-' + row[0]),
                name: row[1],
                quality: row[2],
                era: row[3],
                source: 'Historical simulator input',
                verified: false,
                note: 'Curated historical simulator input; not live verified starter data'
            };
        });
    }
    function pitcherOptionsFor(team, side, context) {
        if (!team) return [];
        return team.era === 'historical' ? historicalPitchersForTeam(team, side) : currentPitchersForTeam(team, side, context);
    }
    function selectedPitcher(side, team, context) {
        var options = pitcherOptionsFor(team, side, context);
        var selectedId = side === 'away' ? state.awayPitcherId : state.homePitcherId;
        return options.filter(function (pitcher) { return pitcher.id === selectedId; })[0] || options[0] || null;
    }
    function pitcherMeta(pitcher) {
        if (!pitcher) return 'No pitcher selected.';
        if (pitcher.confirmed) return "Today's MLB probable starter, not a confirmed starter. Real " + seasonYear() + ' season ERA shown.';
        if (pitcher.verified) return 'Verified on the selected team active roster.';
        return 'Starter list is for simulation selection and may not reflect today\'s confirmed starter.';
    }
    // W_L_FROM_NOTE_20260817: the old pattern was /(\d+\s*-\s*\d+)/, which
    // matches ANY two numbers around a hyphen anywhere in the note -- including
    // a date. The emergency-fallback note reads "...static profile (regenerated
    // 2026-08-04)...", so every starter in both dropdowns rendered as
    // "Name, W-L 2026-08" whenever the live roster feed dropped.
    //
    // Two guards: a win-loss pair is at most three digits a side (no pitcher
    // has 1,000 of either), and it must not be immediately followed by another
    // "-digits", which is what distinguishes 2026-08-04 from 12-7.
    function pitcherRecord(pitcher) {
        // Remove ISO dates BEFORE looking for a record. Matching around them
        // is not enough: in "2026-08-04" the trailing "08-04" is itself a
        // valid-looking pair, and a lookbehind would fix it at the cost of
        // older Safari. Stripping is exact and portable.
        var text = String(pitcher && pitcher.note ? pitcher.note : '')
            .replace(/\d{4}-\d{1,2}-\d{1,2}/g, ' ')
            .replace(/\d{4}-\d{1,2}/g, ' ');
        var match = text.match(/\b(\d{1,3})\s*-\s*(\d{1,3})\b(?!\s*-\s*\d)/);
        return match ? match[1] + '-' + match[2] : null;
    }
    // PITCHER_RATES_20260622: derive real WHIP + K-BB% from cached statsapi
    // season pitching splits. Returns nulls when stats are absent so labels
    // never render baseline/placeholder rates as if they were real.
    function pitcherRealRates(stat) {
        if (!stat) return { whip: null, kbbPct: null };
        var whip = Number(stat.whip);
        var bf = Number(stat.battersFaced || 0);
        var so = Number(stat.strikeOuts || 0);
        var bb = Number(stat.baseOnBalls || 0);
        return {
            whip: Number.isFinite(whip) && whip > 0 ? whip : null,
            kbbPct: bf > 0 ? (so - bb) / bf : null
        };
    }
    function pitcherOptionLabel(pitcher) {
        // Only show stats we actually have; never render placeholder values.
        // Baseline profile ERAs (eraVerified === false on current teams) are
        // model inputs, not real season stats -- never display them as "ERA"
        // (REAL_ERA_LABELS_20260606). Historical/classic curated ERAs keep
        // displaying (real recorded history).
        var parts = [pitcher.name];
        if (pitcher.era != null && pitcher.eraVerified !== false) parts.push('ERA ' + pitcher.era);
        if (pitcher.whip != null) parts.push('WHIP ' + pitcher.whip.toFixed(2));
        if (pitcher.kbbPct != null) parts.push('K-BB% ' + (pitcher.kbbPct * 100).toFixed(1) + '%');
        var record = pitcherRecord(pitcher);
        if (record) parts.push('W-L ' + record);
        return parts.join(', ');
    }
    function pitcherOptionTag(pitcher, selected) {
        return '<option value="' + escapeHtml(pitcher.id) + '"' + (selected ? ' selected' : '') + '>' + escapeHtml(pitcherOptionLabel(pitcher)) + '</option>';
    }
    function strength(team) {
        return (team.offense * 0.38) + (team.runPrevention * 0.25) + (team.startingPitching * 0.22) + (team.bullpen * 0.15);
    }
    function edgeLabel(metric, away, home) {
        var gap = away[metric] - home[metric];
        if (Math.abs(gap) < 2.5) return 'Near even';
        return (gap > 0 ? away.name : home.name) + ' +' + Math.abs(Math.round(gap));
    }
    /**
     * MEASURED_PARK_FACTORS_20260827 -- dated, handedness-aware park effects.
     *
     * The sixty constants above are hand-written, undated and symmetric. They
     * apply today's numbers to a 2023 game, and they hit a left-handed pull hitter
     * in Yankee Stadium exactly as hard as a right-handed one, which is the
     * opposite of what the short porch does.
     *
     * When a measured table is supplied -- built by
     * scripts/build_mlb_park_factors.js from home-and-road splits, regressed by
     * sample size, and containing only seasons strictly BEFORE the one being
     * simulated -- it is used instead, keyed by TEAM ID so a club that moves does
     * not carry its old park's effect with it.
     *
     * With no table supplied, every value below falls through to the constants and
     * nothing changes. That is deliberate: the table ships only once it has been
     * measured to help.
     */
    function parkTableFor(homeTeam) {
        var table = (typeof window !== 'undefined' && window.TMR_MLB_PARK_FACTORS) || null;
        if (!table || !table.seasons) return null;
        var season = (typeof window !== 'undefined' && window.TMR_MLB_PARK_SEASON)
            ? String(window.TMR_MLB_PARK_SEASON)
            : seasonYear();
        var set = table.seasons[season];
        if (!set || !set.parks) return null;
        var id = homeTeam && (homeTeam.mlbId || homeTeam.teamId || homeTeam.id);
        var entry = id != null ? set.parks[String(id)] : null;
        if (!entry && homeTeam && homeTeam.abbreviation) {
            // Fall back to the abbreviation only to FIND the row. The row itself is
            // still the one measured for that club's park.
            for (var k in set.parks) {
                if (set.parks[k].abbr === homeTeam.abbreviation) { entry = set.parks[k]; break; }
            }
        }
        return entry || null;
    }
    function parkRunFactor(homeTeam) {
        var measured = parkTableFor(homeTeam);
        if (measured && Number.isFinite(measured.run)) return measured.run;
        return PARK_RUN_FACTORS[homeTeam && homeTeam.abbreviation] || 1;
    }
    /**
     * Home-run factors for this park, split by the batter's side.
     *
     * `all` is what a batter with unknown handedness gets, and it is what the
     * whole engine used before this existed. A split is only returned when it was
     * measured on enough plate appearances to mean something; otherwise both sides
     * get `all`, which is honest about not knowing rather than guessing.
     */
    function parkHrFactorsFor(homeTeam) {
        var measured = parkTableFor(homeTeam);
        var all = measured && Number.isFinite(measured.hr)
            ? measured.hr
            : (PARK_HR_FACTORS[homeTeam && homeTeam.abbreviation] || 1);
        var l = measured && Number.isFinite(measured.hrLHB) ? measured.hrLHB : all;
        var r = measured && Number.isFinite(measured.hrRHB) ? measured.hrRHB : all;
        return { all: all, L: l, R: r };
    }
    function weatherRunAdjustment(weather) {
        if (!weather) return 0;
        var adjustment = 0;
        if (Number.isFinite(weather.temperature)) {
            if (weather.temperature >= 85) adjustment += 0.12;
            else if (weather.temperature >= 78) adjustment += 0.06;
            else if (weather.temperature <= 48) adjustment -= 0.09;
        }
        // WIND_DIRECTION_20260629: wind blowing OUT carries fly balls (more runs/HR), IN
        // knocks them down. Parse the MLB schedule wind string ("12 mph, Out To CF").
        if (typeof weather.wind === 'string') {
            var wmph = (weather.wind.match(/(\d+)\s*mph/i) || [])[1];
            wmph = wmph ? Number(wmph) : 0;
            if (/\bout\b/i.test(weather.wind)) adjustment += clamp(wmph * 0.006, 0, 0.12);
            else if (/\bin\b/i.test(weather.wind)) adjustment -= clamp(wmph * 0.005, 0, 0.10);
        } else if (Number.isFinite(weather.gust) && weather.gust >= 18) adjustment += 0.04;
        if (Number.isFinite(weather.precipitation) && weather.precipitation > 0) adjustment -= 0.08;
        return clamp(adjustment, -0.22, 0.24);
    }
    // REMOVED 27 Aug 2026 -- buildBoxScoreLegacy and controlledFinalScore.
    //
    // A Poisson final-score generator and the box score it fed. Both were
    // unreachable: nothing called buildBoxScoreLegacy and nothing but it called
    // controlledFinalScore. They are deleted rather than left in place because
    // buildBoxScoreLegacy opened with `var random = Math.random` -- it ignored the
    // seed entirely. Reconnecting it by accident would have silently replaced the
    // seeded plate-appearance simulation with unreproducible Poisson draws, and
    // the box score would still have looked plausible.
    //
    // The code is in git history at b26ad22a1 if it is ever wanted back.
    // Also removed with the legacy path: inningWeights, distributeRuns,
    // hitTotalForRuns, errorTotal, allocateWhole and poisson. Each was reachable
    // only from controlledFinalScore or buildBoxScoreLegacy once those went.
    // tests/mlb-no-legacy-path-test.js fails if either name returns.
    function weightedAllocate(total, weights, random, caps, minimums) {
        var count = weights.length;
        var values = [];
        var remaining = Math.max(0, Math.round(total));
        for (var i = 0; i < count; i += 1) {
            var min = minimums && minimums[i] ? minimums[i] : 0;
            values[i] = min;
            remaining -= min;
        }
        remaining = Math.max(0, remaining);
        var guard = 0;
        while (remaining > 0 && guard < 1000) {
            guard += 1;
            var available = [];
            var totalWeight = 0;
            for (var j = 0; j < count; j += 1) {
                var cap = caps && Number.isFinite(caps[j]) ? caps[j] : 99;
                if (values[j] < cap) {
                    var weight = Math.max(0.01, Number(weights[j] || 1));
                    available.push({ index: j, weight: weight });
                    totalWeight += weight;
                }
            }
            if (!available.length) break;
            var pick = random() * totalWeight;
            for (var k = 0; k < available.length; k += 1) {
                pick -= available[k].weight;
                if (pick <= 0 || k === available.length - 1) {
                    values[available[k].index] += 1;
                    remaining -= 1;
                    break;
                }
            }
        }
        return values;
    }
    function sumAllocated(rows, key) {
        return rows.reduce(function (total, row) { return total + Number(row[key] || 0); }, 0);
    }
    function capBaserunnerOutliers(rows) {
        rows.forEach(function (row) {
            var outs = Number(row.outs || 0);
            var maxNoDamageHits = outs <= 3 ? 2 : (outs <= 6 ? 3 : 5);
            if (!row.r && row.h > maxNoDamageHits) row.r = Math.min(row.h - maxNoDamageHits, 2);
            if (row.er > row.r) row.er = row.r;
        });
    }
    function rosterNamesForBatters(roster) {
        var players = Array.isArray(roster && roster.players) ? roster.players : [];
        var pitchers = /^(P|SP|RP|CP|Relief|Pitcher)$/i;
        return players.filter(function (player) { return !pitchers.test(String(player.position || '')); }).map(function (player) {
            var pos = playerPositionLabel(player);
            return player.name + (pos ? ' (' + pos + ')' : '');
        }).slice(0, 9);
    }
    function rosterBatterSlotStats(roster, opposingHand) {
        var players = Array.isArray(roster && roster.players) ? roster.players : [];
        var pitchers = /^(P|SP|RP|CP|Relief|Pitcher)$/i;
        return players.filter(function (player) { return !pitchers.test(String(player.position || '')); }).slice(0, 9).map(function (player) {
            var seasonStat = player && player.mlbId ? cachedPlayerStat(player.mlbId, 'hitting') : null;
            var splitStat = player && player.mlbId && opposingHand ? cachedPlayerSplitVs(player.mlbId, 'hitting', opposingHand) : null;
            var splitPa = splitStat ? Number(splitStat.plateAppearances) : 0;
            var splitOk = splitStat && Number.isFinite(Number(splitStat.ops)) && splitPa >= 25;
            var seasonPa = seasonStat ? Number(seasonStat.plateAppearances) : 0;
            // SMALL_SAMPLE_REGRESSION_20260628: lowered the hard cutoff (was 30 PA) so a
            // bench bat with real numbers is no longer thrown out and rendered as a flat
            // league-average .245 hitter (a .105 backup catcher used to "hit" .248). Below
            // a full sample, each rate is regressed toward league by plate appearances, so
            // limited/weak hitters trend toward their (noise-corrected) true talent rather
            // than league average, and a hot small-sample line is not taken at face value.
            var seasonOk = seasonStat && Number.isFinite(Number(seasonStat.ops)) && seasonPa >= 15;
            var stat;
            var source;
            if (splitOk) {
                stat = splitStat;
                source = 'split';
            } else if (seasonOk) {
                stat = seasonStat;
                source = 'season';
            } else {
                stat = null;
                source = null;
            }
            var hasReal = !!stat;
            var paUsed = hasReal ? Number(stat.plateAppearances || 0) : 0;
            // Reliability weight: full trust by ~250 PA, floored so a real-but-tiny sample
            // still nudges off league average toward the player's observed line.
            var rw = batterTrust(paUsed);
            var LG = { avg: 0.245, slg: 0.400, ops: 0.715, kRate: 0.225, bbRate: 0.085, hrRate: 0.033 };
            function reg(obs, lg) { return (obs == null || !Number.isFinite(obs)) ? lg : obs * rw + lg * (1 - rw); }
            var hrCount = seasonStat ? Number(seasonStat.homeRuns || 0) : 0;
            var hrRateObs = seasonOk && Number(seasonStat.atBats) > 0 ? hrCount / Number(seasonStat.atBats) : null;
            var kRateObs = hasReal && Number(stat.plateAppearances) > 0 ? Number(stat.strikeOuts || 0) / Number(stat.plateAppearances) : null;
            var bbRateObs = hasReal && Number(stat.plateAppearances) > 0 ? Number(stat.baseOnBalls || 0) / Number(stat.plateAppearances) : null;
            // Per-player base-stealing from real SB/CS (so speedsters run and sluggers
            // do not). Raw = attempts per time reaching 1B; normalized to the team rate
            // later in evBuildSide so the league SB total stays calibrated.
            var sSb = seasonStat ? Number(seasonStat.stolenBases || 0) : 0;
            var sCs = seasonStat ? Number(seasonStat.caughtStealing || 0) : 0;
            var sOn1b = seasonStat ? (Number(seasonStat.hits || 0) - Number(seasonStat.doubles || 0) - Number(seasonStat.triples || 0) - Number(seasonStat.homeRuns || 0) + Number(seasonStat.baseOnBalls || 0)) : 0;
            var sAtt = sSb + sCs;
            return {
                name: player.name,
                position: playerPositionLabel(player),
                mlbId: player.mlbId || null,
                // A roster entry that already knows which side he stands on is
                // believed. The cached profile lookup only fires when it does not,
                // which is what makes handedness available offline and in backtests.
                batSide: (player && player.batSide)
                    || (player && player.mlbId ? batSideOf(player.mlbId) : null),
                ops: hasReal ? reg(Number(stat.ops), LG.ops) : null,
                avg: hasReal ? reg(Number(stat.avg), LG.avg) : null,
                slg: hasReal ? reg(Number(stat.slg), LG.slg) : null,
                // Raw (un-regressed) real line for DISPLAY only; the regressed values above
                // drive the simulation model.
                realAvgRaw: hasReal ? Number(stat.avg) : null,
                realOpsRaw: hasReal ? Number(stat.ops) : null,
                // SLUGGING AND ON-BASE, FOR THE BOX ROW.
                //
                // Both raw, both real, neither derived from this game. statsapi
                // publishes obp directly; where it does not, OPS minus SLG is
                // the identity that defines it rather than an estimate of it, so
                // it is computed only from two numbers that are themselves real
                // and is left null when either is missing.
                realSlgRaw: hasReal && stat.slg != null ? Number(stat.slg) : null,
                realObpRaw: hasReal
                    ? (stat.obp != null ? Number(stat.obp)
                        : ((stat.ops != null && stat.slg != null)
                            ? Number(stat.ops) - Number(stat.slg) : null))
                    : null,
                hr: hrCount,
                ab: hasReal ? Number(stat.atBats || 0) : 0,
                pa: paUsed,
                hrRate: hasReal ? reg(hrRateObs, LG.hrRate) : null,
                kRate: hasReal ? reg(kRateObs, LG.kRate) : null,
                bbRate: hasReal ? reg(bbRateObs, LG.bbRate) : null,
                real: hasReal,
                statSource: source,
                vsHand: opposingHand || null,
                sbRawRate: sOn1b >= 25 ? clamp(sAtt / sOn1b, 0, 0.6) : null,
                stealSucc: sAtt >= 6 ? clamp(sSb / sAtt, 0.5, 0.95) : null
            };
        });
    }
    function rosterNamesForPitchers(roster, starter) {
        var players = Array.isArray(roster && roster.players) ? roster.players : [];
        var names = [];
        if (starter && starter.name) names.push(starter.name);
        players.filter(function (player) { return /^(P|SP|RP|CP)$|Relief|Pitcher/i.test(String(player.position || '')); }).forEach(function (player) {
            if (names.map(normalizeName).indexOf(normalizeName(player.name)) === -1) names.push(player.name);
        });
        return names.slice(0, 3);
    }
    function historicalRosterForTeam(team) {
        var key = team && (team.id || '').replace(/^classic-/, '');
        var batters = {
            '1927-nyy': ['Earle Combs (CF)', 'Mark Koenig (SS)', 'Babe Ruth (RF)', 'Lou Gehrig (1B)', 'Bob Meusel (LF)', 'Tony Lazzeri (2B)', 'Joe Dugan (3B)', 'Pat Collins (C)', 'Benny Bengough (C)'],
            '1939-nyy': ['Frankie Crosetti (SS)', 'Red Rolfe (3B)', 'Charlie Keller (RF)', 'Joe DiMaggio (CF)', 'Bill Dickey (C)', 'Joe Gordon (2B)', 'Tommy Henrich (1B)', 'George Selkirk (LF)', 'Babe Dahlgren (1B)'],
            '1955-bkn': ['Jim Gilliam (2B)', 'Pee Wee Reese (SS)', 'Duke Snider (CF)', 'Roy Campanella (C)', 'Gil Hodges (1B)', 'Jackie Robinson (3B)', 'Carl Furillo (RF)', 'Sandy Amoros (LF)', 'Don Zimmer (2B)'],
            '1961-nyy': ['Bobby Richardson (2B)', 'Tony Kubek (SS)', 'Roger Maris (RF)', 'Mickey Mantle (CF)', 'Elston Howard (C)', 'Yogi Berra (LF)', 'Bill Skowron (1B)', 'Clete Boyer (3B)', 'Hector Lopez (LF)'],
            '1969-nym': ['Tommie Agee (CF)', 'Bud Harrelson (SS)', 'Cleon Jones (LF)', 'Art Shamsky (RF)', 'Ed Kranepool (1B)', 'Ken Boswell (2B)', 'Jerry Grote (C)', 'Wayne Garrett (3B)', 'Ron Swoboda (RF)'],
            '1975-cin': ['Pete Rose (3B)', 'Ken Griffey (RF)', 'Joe Morgan (2B)', 'Johnny Bench (C)', 'Tony Perez (1B)', 'George Foster (LF)', 'Dave Concepcion (SS)', 'Cesar Geronimo (CF)', 'Dan Driessen (1B)'],
            '1984-det': ['Lou Whitaker (2B)', 'Alan Trammell (SS)', 'Kirk Gibson (RF)', 'Lance Parrish (C)', 'Darrell Evans (1B)', 'Chet Lemon (CF)', 'Larry Herndon (LF)', 'Tom Brookens (3B)', 'Dave Bergman (1B)'],
            '1986-nym': ['Lenny Dykstra (CF)', 'Wally Backman (2B)', 'Keith Hernandez (1B)', 'Gary Carter (C)', 'Darryl Strawberry (RF)', 'George Foster (LF)', 'Ray Knight (3B)', 'Rafael Santana (SS)', 'Mookie Wilson (OF)'],
            '1988-lad': ['Steve Sax (2B)', 'Mickey Hatcher (LF)', 'Kirk Gibson (RF)', 'Mike Marshall (1B)', 'John Shelby (CF)', 'Mike Scioscia (C)', 'Jeff Hamilton (3B)', 'Alfredo Griffin (SS)', 'Franklin Stubbs (1B)'],
            '1995-atl': ['Marquis Grissom (CF)', 'Mark Lemke (2B)', 'Chipper Jones (3B)', 'Fred McGriff (1B)', 'David Justice (RF)', 'Ryan Klesko (LF)', 'Javy Lopez (C)', 'Jeff Blauser (SS)', 'Mike Devereaux (OF)'],
            '1998-nyy': ['Chuck Knoblauch (2B)', 'Derek Jeter (SS)', 'Paul ONeill (RF)', 'Bernie Williams (CF)', 'Tino Martinez (1B)', 'Darryl Strawberry (DH)', 'Jorge Posada (C)', 'Scott Brosius (3B)', 'Chad Curtis (LF)'],
            '2001-sea': ['Ichiro Suzuki (RF)', 'Mark McLemore (LF)', 'Bret Boone (2B)', 'Edgar Martinez (DH)', 'John Olerud (1B)', 'Mike Cameron (CF)', 'David Bell (3B)', 'Dan Wilson (C)', 'Carlos Guillen (SS)'],
            '2004-bos': ['Johnny Damon (CF)', 'Orlando Cabrera (SS)', 'Manny Ramirez (LF)', 'David Ortiz (DH)', 'Kevin Millar (1B)', 'Trot Nixon (RF)', 'Jason Varitek (C)', 'Bill Mueller (3B)', 'Mark Bellhorn (2B)'],
            '2016-chc': ['Dexter Fowler (CF)', 'Kris Bryant (3B)', 'Anthony Rizzo (1B)', 'Ben Zobrist (LF)', 'Addison Russell (SS)', 'Willson Contreras (C)', 'Jason Heyward (RF)', 'Javier Baez (2B)', 'Kyle Schwarber (DH)'],
            '2017-hou': ['George Springer (CF)', 'Alex Bregman (3B)', 'Jose Altuve (2B)', 'Carlos Correa (SS)', 'Yuli Gurriel (1B)', 'Brian McCann (C)', 'Marwin Gonzalez (LF)', 'Josh Reddick (RF)', 'Carlos Beltran (DH)'],
            '2019-wsh': ['Trea Turner (SS)', 'Adam Eaton (RF)', 'Anthony Rendon (3B)', 'Juan Soto (LF)', 'Howie Kendrick (1B)', 'Asdrubal Cabrera (2B)', 'Victor Robles (CF)', 'Yan Gomes (C)', 'Kurt Suzuki (C)'],
            '2020-lad': ['Mookie Betts (RF)', 'Corey Seager (SS)', 'Justin Turner (3B)', 'Max Muncy (1B)', 'Will Smith (C)', 'Cody Bellinger (CF)', 'AJ Pollock (LF)', 'Chris Taylor (2B)', 'Joc Pederson (DH)'],
            '2021-atl': ['Jorge Soler (RF)', 'Freddie Freeman (1B)', 'Ozzie Albies (2B)', 'Austin Riley (3B)', 'Eddie Rosario (LF)', 'Adam Duvall (CF)', 'Dansby Swanson (SS)', 'Travis dArnaud (C)', 'Joc Pederson (DH)'],
            '2022-hou': ['Jose Altuve (2B)', 'Jeremy Pena (SS)', 'Yordan Alvarez (DH)', 'Alex Bregman (3B)', 'Kyle Tucker (RF)', 'Yuli Gurriel (1B)', 'Chas McCormick (CF)', 'Martin Maldonado (C)', 'Trey Mancini (LF)'],
            '2023-tex': ['Marcus Semien (2B)', 'Corey Seager (SS)', 'Adolis Garcia (RF)', 'Evan Carter (LF)', 'Josh Jung (3B)', 'Nathaniel Lowe (1B)', 'Mitch Garver (DH)', 'Jonah Heim (C)', 'Leody Taveras (CF)']
        };
        var pitchers = (HISTORICAL_PITCHERS[team && team.id] || []).map(function (row) { return { name: row[1], position: 'P' }; });
        return batters[key] ? { players: batters[key].map(function (name) { return { name: name.replace(/\s+\([A-Z0-9]+\)$/, ''), position: (name.match(/\(([A-Z0-9]+)\)$/) || [null, ''])[1] }; }).concat(pitchers), source: 'Curated historical roster names' } : null;
    }
    function rosterForTeam(team, roster) {
        var validated = validatedRosterForTeam(team, roster);
        if (validated && validated.players && validated.players.length) return validated;
        if (team && team.era === 'historical') return historicalRosterForTeam(team);
        return null;
    }
    function modeledBatterLines(team, line, random, roster, opposingHand) {
        var rosterNames = rosterNamesForBatters(roster);
        var slotStats = rosterBatterSlotStats(roster, opposingHand);
        var slotPosBase = [1.12, 1.02, 1.2, 1.15, 1.04, 0.98, 0.9, 0.86, 0.72];
        var runPosBase = [1.2, 1.1, 1.18, 1.05, 0.92, 0.9, 0.78, 0.78, 0.58];
        var kPosBase = [0.75, 0.9, 0.85, 0.95, 1.05, 1.1, 1.18, 1.2, 1.12];
        function opsFactor(stat) {
            if (!stat || !stat.real) return 1;
            return clamp(stat.ops / 0.720, 0.7, 1.45);
        }
        function kFactor(stat) {
            if (!stat || !stat.real || stat.kRate == null) return 1;
            return clamp(stat.kRate / 0.225, 0.55, 1.55);
        }
        function bbFactor(stat) {
            if (!stat || !stat.real || stat.bbRate == null) return 1;
            return clamp(stat.bbRate / 0.085, 0.55, 1.55);
        }
        var hitWeights = slotPosBase.map(function (base, i) { return base * opsFactor(slotStats[i]); });
        var runWeights = runPosBase.map(function (base, i) { return base * opsFactor(slotStats[i]); });
        var bbWeights = runPosBase.map(function (base, i) { return base * bbFactor(slotStats[i]); });
        var kWeights = kPosBase.map(function (base, i) { return base * kFactor(slotStats[i]); });
        var hits = weightedAllocate(line.hits, hitWeights, random, [5, 5, 5, 5, 4, 4, 4, 4, 4]);
        var runs = weightedAllocate(line.runs, runWeights, random, [4, 4, 4, 3, 3, 3, 3, 3, 3]);
        var rbiTotal = Math.max(0, line.runs - (random() < 0.35 ? 1 : 0));
        var rbi = weightedAllocate(rbiTotal, hitWeights.map(function (weight, index) { return weight + hits[index] * 0.45; }), random, [5, 5, 6, 6, 5, 5, 4, 4, 3]);
        var walks = weightedAllocate(clamp(Math.round(2 + random() * 4 + (team.offense - 100) * 0.04), 1, 8), bbWeights, random, [3, 3, 3, 3, 3, 3, 2, 2, 2]);
        var strikeouts = weightedAllocate(clamp(Math.round(6 + random() * 5 - (team.offense - 100) * 0.03), 3, 14), kWeights, random, [3, 3, 3, 4, 4, 4, 4, 4, 4]);
        var hrTotal = 0;
        var hrWeights = slotStats.map(function (stat, i) {
            var base = i >= 2 && i <= 5 ? 1.1 : 0.85;
            if (stat && stat.real && stat.hrRate != null) return base * clamp(stat.hrRate / 0.035, 0.2, 3.5);
            return base;
        });
        var hrRateSum = 0;
        var realHrSlots = 0;
        slotStats.forEach(function (s) {
            if (s && s.real && s.hrRate != null) {
                hrRateSum += s.hrRate;
                realHrSlots += 1;
            }
        });
        var meanHrRate = realHrSlots >= 5 ? hrRateSum / realHrSlots : 0.030;
        var teamAbEstimate = 32 + Math.floor(random() * 4);
        hrTotal = clamp(Math.round(meanHrRate * teamAbEstimate + (random() - 0.5) * 0.8), 0, 5);
        if (line.runs >= 7 && hrTotal < 2) hrTotal = 2;
        var hrPerSlot = weightedAllocate(hrTotal, hrWeights, random, [3, 3, 3, 3, 3, 2, 2, 2, 1]);
        return slotPosBase.map(function (_, index) {
            var statRow = slotStats[index];
            var topOfOrderBonus = index < 5 && random() < 0.45 ? 1 : 0;
            var ab = clamp(3 + Math.floor(random() * 2) + topOfOrderBonus, 2, 6);
            if (ab < hits[index]) ab = hits[index];
            if (strikeouts[index] > ab - hits[index]) strikeouts[index] = Math.max(0, ab - hits[index]);
            var hr = Math.min(hrPerSlot[index] || 0, hits[index]);
            var plainName = (statRow && statRow.name) || (rosterNames[index] ? rosterNames[index].replace(/\s*\([^)]*\)\s*$/, '') : '');
            var rawPos = (statRow && statRow.position) || ((rosterNames[index] || '').match(/\(([A-Z0-9]+)\)\s*$/) || [null, ''])[1];
            var gameAvg = ab > 0 ? hits[index] / ab : 0;
            var displayAvg = statRow && statRow.real && statRow.realAvgRaw != null ? statRow.realAvgRaw : gameAvg;
            var displayOps = statRow && statRow.real && statRow.realOpsRaw != null ? statRow.realOpsRaw : clamp(displayAvg * 2.55 + 0.18, 0.45, 1.25);
            return {
                name: (statRow && statRow.name && (statRow.position ? statRow.name + ' (' + statRow.position + ')' : statRow.name)) || rosterNames[index] || '',
                playerName: plainName,
                rawPos: rawPos,
                avg: displayAvg,
                ops: displayOps,
                ab: ab,
                r: runs[index],
                h: hits[index],
                hr: hr,
                rbi: rbi[index],
                bb: walks[index],
                so: strikeouts[index],
                statSource: statRow && statRow.real ? ((statRow.statSource === 'split' && statRow.vsHand ? ('Real ' + seasonYear() + ' vs ' + statRow.vsHand + 'HP OPS ' + (statRow.realOpsRaw != null ? statRow.realOpsRaw : statRow.ops).toFixed(3) + ' / AVG ' + (statRow.realAvgRaw != null ? statRow.realAvgRaw : statRow.avg).toFixed(3)) : ('Real ' + seasonYear() + ' season OPS ' + (statRow.realOpsRaw != null ? statRow.realOpsRaw : statRow.ops).toFixed(3) + ' / AVG ' + (statRow.realAvgRaw != null ? statRow.realAvgRaw : statRow.avg).toFixed(3))) + (statRow.hrRate != null ? ' / HR ' + statRow.hr : '')) : null
            };
        }).filter(function (row) { return row.name; });
    }
    function outsToIp(outs) {
        var innings = Math.floor(outs / 3);
        var remainder = outs % 3;
        return innings + (remainder ? '.' + remainder : '.0');
    }
    // IP_NOTATION_PARSE_FIX_20260727: MLB's own innings-pitched strings use this
    // SAME "X.1"/"X.2" = one/two outs notation (never .3), NOT plain decimal - a
    // real "180.1" IP (541 outs) read as Number("180.1") gives 180.1, i.e. ~0.23
    // innings short of the truth, and previously fed straight into per-start/
    // per-9 rate math throughout this file. Converts to real outs first, so
    // decimal innings (when needed) are always outs/3, never a naive Number()
    // parse of the fraction digit.
    function ipStringToOuts(ipStr) {
        var s = String(ipStr == null ? '0' : ipStr);
        var dot = s.indexOf('.');
        var whole = parseInt(dot === -1 ? s : s.slice(0, dot), 10);
        if (!Number.isFinite(whole)) whole = 0;
        var frac = dot === -1 ? 0 : parseInt(s.slice(dot + 1), 10);
        if (frac !== 1 && frac !== 2) frac = 0;
        return whole * 3 + frac;
    }
    function ipStringToDecimal(ipStr) { return ipStringToOuts(ipStr) / 3; }
    function modeledPitcherLines(team, opponentLine, starter, random, roster) {
        if (!roster || !roster.players || !roster.players.length) return [];
        var expectedDamage = opponentLine.runs + Math.max(0, opponentLine.hits - 7) * 0.35;
        var starterQuality = Number(starter && starter.quality);
        if (!Number.isFinite(starterQuality)) starterQuality = 100;
        var starterEra = Number(starter && starter.era);
        var starterStat = starter && starter.mlbId ? cachedPlayerStat(starter.mlbId, 'pitching') : null;
        var starterIpAvg = null, starterK9 = null, starterBB9 = null, starterHr9 = null;
        if (starterStat) {
            var statIp = Number(String(starterStat.inningsPitched || '0'));
            var statGs = Number(starterStat.gamesStarted || 0);
            if (statIp > 0 && statGs > 0) starterIpAvg = statIp / statGs;
            if (statIp > 0) {
                starterK9 = Number(starterStat.strikeOuts || 0) / statIp * 9;
                starterBB9 = Number(starterStat.baseOnBalls || 0) / statIp * 9;
                starterHr9 = Number(starterStat.homeRuns || 0) / statIp * 9;
            }
        }
        var qualityOuts = clamp(Math.round((starterQuality - 100) * 0.08), -3, 3);
        var eraOuts = Number.isFinite(starterEra) ? clamp(Math.round((4.2 - starterEra) * 0.9), -2, 2) : 0;
        var bullpenTrust = clamp(Math.round((team.bullpen - 100) * 0.04), -2, 2);
        var starterOuts;
        if (Number.isFinite(starterIpAvg)) {
            var realExpected = clamp(Math.round(starterIpAvg * 3), 9, 22);
            var damagePenalty = Math.floor(expectedDamage * 0.45);
            starterOuts = clamp(realExpected - damagePenalty + Math.floor(random() * 3) - 1, 9, 23);
        } else {
            starterOuts = clamp(17 - Math.floor(expectedDamage * 0.65) + Math.floor(random() * 4) + qualityOuts + eraOuts - Math.max(0, bullpenTrust), 9, 22);
        }
        if (opponentLine.runs >= 7 || opponentLine.hits >= 13) starterOuts = clamp(starterOuts - 2 - Math.max(0, bullpenTrust), 8, 18);
        if (starterQuality >= 112 && opponentLine.runs <= 3 && opponentLine.hits <= 8) starterOuts = clamp(starterOuts + 2, 15, 23);
        if (starterQuality <= 92 || (Number.isFinite(starterEra) && starterEra >= 4.9)) starterOuts = clamp(starterOuts - 1, 8, 19);
        if (Number.isFinite(starterK9) && Number.isFinite(starterBB9)) {
            var pullPitches = 95 + Math.floor(random() * 18);
            var pitchesPerPa = clamp(3.80 + (starterK9 - 8.5) * 0.05 + (starterBB9 - 3.0) * 0.07, 3.45, 4.45);
            var batterReachRate = 0.305 + clamp((starterBB9 - 3.0) * 0.010, -0.04, 0.05);
            var paForStarter = starterOuts / (1 - batterReachRate);
            var pitchEstimate = paForStarter * pitchesPerPa;
            if (pitchEstimate > pullPitches) {
                var cappedPa = pullPitches / pitchesPerPa;
                var cappedOuts = Math.floor(cappedPa * (1 - batterReachRate));
                starterOuts = clamp(Math.min(starterOuts, cappedOuts), 9, 22);
            }
        }
        var reliefOuts = 27 - starterOuts;
        var secondRelief = reliefOuts >= 9 ? clamp(3 + Math.floor(random() * 3), 3, reliefOuts - 3) : Math.floor(reliefOuts / 2);
        var outs = [starterOuts, secondRelief, reliefOuts - secondRelief];
        var outWeights = outs.map(function (out) { return Math.max(1, out / 3); });
        var starterRunRisk = clamp(1 + ((100 - starterQuality) * 0.012) + (Number.isFinite(starterEra) ? (starterEra - 4.2) * 0.16 : 0), 0.58, 1.55);
        var reliefRunRisk = clamp(1 + ((100 - team.bullpen) * 0.014), 0.72, 1.45);
        var runs = weightedAllocate(opponentLine.runs, outWeights.map(function (weight, index) { return weight * (index === 0 ? starterRunRisk : reliefRunRisk); }), random, outs.map(function (out) { return clamp(Math.ceil(out / 3) + 3, 1, 8); }));
        var hitCaps = outs.map(function (out, index) {
            var cap = Math.ceil(out * 0.72) + runs[index] * 2 + (index === 0 ? 3 : 1);
            var max = index === 0 ? 12 : (out <= 3 ? 4 : 5);
            if (!runs[index] && out <= 6) max = Math.min(max, out <= 3 ? 3 : 4);
            return clamp(cap, 1, max);
        });
        var hits = weightedAllocate(opponentLine.hits, outWeights.map(function (weight, index) { return weight * (index === 0 ? starterRunRisk : reliefRunRisk) + runs[index] * 1.1; }), random, hitCaps);
        var bullpenLive = teamLiveBullpenFactor(team);
        var bullpenK9 = bullpenLive && Number.isFinite(bullpenLive.meanK9) ? bullpenLive.meanK9 : null;
        var bullpenBb9 = bullpenLive && Number.isFinite(bullpenLive.meanBb9) ? bullpenLive.meanBb9 : null;
        var bullpenHr9 = bullpenLive && Number.isFinite(bullpenLive.meanHr9) ? bullpenLive.meanHr9 : null;
        var teamWalkTotal;
        var teamKTotal;
        var reliefOutsTotal = outs[1] + outs[2];
        if (Number.isFinite(starterBB9) && Number.isFinite(starterK9)) {
            var starterExpectedBB = (starterBB9 / 9) * starterOuts;
            var reliefBB = Number.isFinite(bullpenBb9)
                ? (bullpenBb9 / 9) * reliefOutsTotal
                : clamp((100 - team.bullpen) * 0.015 + random() * 2, 0.4, 4);
            teamWalkTotal = clamp(Math.round(starterExpectedBB + reliefBB + (random() - 0.5)), 1, 9);
            var starterExpectedK = (starterK9 / 9) * starterOuts;
            var reliefK = Number.isFinite(bullpenK9)
                ? (bullpenK9 / 9) * reliefOutsTotal
                : clamp(2 + (team.bullpen - 100) * 0.02 + random() * 2.5, 1, 6);
            teamKTotal = clamp(Math.round(starterExpectedK + reliefK + (random() - 0.5) * 1.5), 3, 18);
        } else {
            teamWalkTotal = clamp(Math.round(2 + random() * 3 + (100 - team.bullpen) * 0.015), 1, 8);
            teamKTotal = clamp(Math.round(7 + random() * 5 + (starterQuality - 100) * 0.05 + (team.bullpen - 100) * 0.018), 3, 16);
        }
        var walks = weightedAllocate(teamWalkTotal, outWeights.map(function (weight, index) { return weight * (index === 0 ? starterRunRisk : reliefRunRisk); }), random, outs.map(function (out) { return clamp(Math.ceil(out / 4) + 1, 1, 4); }));
        var starterKWeight = Number.isFinite(starterK9) ? clamp(starterK9 / 8.5, 0.55, 1.6) : clamp(1 + (starterQuality - 100) * 0.01, 0.75, 1.35);
        var reliefKWeight = Number.isFinite(bullpenK9) ? clamp(bullpenK9 / 8.5, 0.6, 1.6) : clamp(1 + (team.bullpen - 100) * 0.008, 0.8, 1.25);
        var strikeouts = weightedAllocate(teamKTotal, outWeights.map(function (weight, index) { return weight * (index === 0 ? starterKWeight : reliefKWeight); }), random, outs.map(function (out) { return Math.max(1, out); }));
        var starterHrExpected = Number.isFinite(starterHr9) ? (starterHr9 / 9) * starterOuts : null;
        var reliefHrExpected = Number.isFinite(bullpenHr9) ? (bullpenHr9 / 9) * reliefOutsTotal : null;
        var hrTeamTotal;
        if (Number.isFinite(starterHrExpected) && Number.isFinite(reliefHrExpected)) {
            hrTeamTotal = clamp(Math.round(starterHrExpected + reliefHrExpected + (random() - 0.5) * 0.8), 0, 5);
        } else {
            hrTeamTotal = clamp(Math.round(opponentLine.runs * 0.22 + random()), 0, 4);
        }
        var starterHrShare = Number.isFinite(starterHrExpected) ? starterHrExpected : runs[0] + 0.35;
        var setupHrShare = Number.isFinite(bullpenHr9) ? (bullpenHr9 / 9) * outs[1] : runs[1] + 0.35;
        var closerHrShare = Number.isFinite(bullpenHr9) ? (bullpenHr9 / 9) * outs[2] : runs[2] + 0.35;
        var hrWeights = [Math.max(0.05, starterHrShare), Math.max(0.05, setupHrShare), Math.max(0.05, closerHrShare)];
        var homers = weightedAllocate(hrTeamTotal, hrWeights, random, runs.map(function (run) { return Math.min(3, run + 1); }));
        var rosterNames = rosterNamesForPitchers(roster, starter);
        var names = [rosterNames[0] || (starter && starter.name) || '', rosterNames[1] || '', rosterNames[2] || ''];
        var rows = names.map(function (name, index) {
            return {
                name: name,
                outs: outs[index],
                ip: outsToIp(outs[index]),
                h: hits[index],
                r: runs[index],
                er: Math.max(0, runs[index] - (runs[index] && random() < 0.16 ? 1 : 0)),
                bb: walks[index],
                so: strikeouts[index],
                hr: homers[index]
            };
        }).filter(function (row) { return row.name && row.outs > 0; });
        return rows;
    }
    function lineupStatusFor(team, roster) {
        if (!roster || !roster.players || !roster.players.length) return null;
        if (team && team.era === 'historical') return { status: 'historical', badge: 'Curated historical lineup', confirmed: false };
        return {
            status: roster.lineupStatus || 'roster',
            badge: roster.lineupBadge || 'Active roster fallback (not a set batting order)',
            confirmed: !!roster.lineupConfirmed,
            // LINEUP_INTEGRITY_20260722 - hierarchy step 6 (freshness + provenance)
            rosterFeed: roster.rosterFeed || null,
            rosterFetchedAt: roster.rosterFetchedAt || roster.fetchedAt || null,
            lineupFeed: roster.lineupFeed || null,
            lineupFetchedAt: roster.lineupFetchedAt || null,
            lineupSourceGamePk: roster.lineupSourceGamePk || null,
            lineupSourceGameDate: roster.lineupSourceGameDate || null,
            removals: roster.lineupRemovals || [],
            backfills: roster.lineupBackfills || [],
            substitutesRejected: roster.substitutesRejected || [],
            todayTransactions: roster.todayTransactions || [],
            injuryListFailed: !!roster.injuryListFailed
        };
    }
    // LINEUP_INTEGRITY_20260722: human-readable "how fresh is this" line.
    function lineupFreshnessNote(info) {
        if (!info) return '';
        var bits = [];
        function ago(ts) {
            if (!ts) return null;
            var mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
            return mins < 1 ? 'just now' : (mins < 60 ? mins + ' min ago' : Math.round(mins / 60) + ' hr ago');
        }
        var rAgo = ago(info.rosterFetchedAt);
        if (info.rosterFeed) bits.push('Active roster: ' + info.rosterFeed + (rAgo ? ' (refreshed ' + rAgo + ')' : ''));
        var lAgo = ago(info.lineupFetchedAt);
        if (info.lineupFeed) {
            bits.push('Lineup: ' + info.lineupFeed +
                (info.lineupSourceGameDate ? ', game ' + info.lineupSourceGameDate : '') +
                (info.lineupSourceGamePk ? ' #' + info.lineupSourceGamePk : '') +
                (lAgo ? ' (refreshed ' + lAgo + ')' : ''));
        }
        if (info.injuryListFailed) bits.push('Injury list did not load. Players on the injured list may still appear.');
        if (info.substitutesRejected && info.substitutesRejected.length) {
            bits.push('In-game substitutes excluded: ' + info.substitutesRejected.map(function (s) { return s.name + ' (slot ' + s.slot + ')'; }).join(', '));
        }
        if (info.removals && info.removals.length) {
            bits.push('Removed as inactive: ' + info.removals.map(function (r) { return r.name + ' - ' + r.reason; }).join('; '));
        }
        if (info.backfills && info.backfills.length) {
            bits.push('Backfilled from active roster: ' + info.backfills.map(function (b) { return b.name + ' (slot ' + b.slot + ')'; }).join(', '));
        }
        if (info.todayTransactions && info.todayTransactions.length) {
            bits.push('Same-day transactions detected: ' + info.todayTransactions.length);
        }
        return bits.join(' | ');
    }
    function modeledPlayerBox(away, home, awayLine, homeLine, awayPitcher, homePitcher, random, rosterContext) {
        var awayRoster = rosterForTeam(away, rosterContext && rosterContext.away);
        var homeRoster = rosterForTeam(home, rosterContext && rosterContext.home);
        return {
            away: {
                batters: modeledBatterLines(away, awayLine, random, awayRoster, homePitcher && homePitcher.mlbId ? pitchHandOf(homePitcher.mlbId) : null),
                pitchers: modeledPitcherLines(away, homeLine, awayPitcher, random, awayRoster),
                rosterSource: awayRoster && awayRoster.players && awayRoster.players.length ? (awayRoster.source || 'Projected lineup from verified active roster names') : 'Lineup unavailable. Verified roster data could not be loaded.',
                lineupStatus: lineupStatusFor(away, awayRoster)
            },
            home: {
                batters: modeledBatterLines(home, homeLine, random, homeRoster, awayPitcher && awayPitcher.mlbId ? pitchHandOf(awayPitcher.mlbId) : null),
                pitchers: modeledPitcherLines(home, awayLine, homePitcher, random, homeRoster),
                rosterSource: homeRoster && homeRoster.players && homeRoster.players.length ? (homeRoster.source || 'Projected lineup from verified active roster names') : 'Lineup unavailable. Verified roster data could not be loaded.',
                lineupStatus: lineupStatusFor(home, homeRoster)
            }
        };
    }
    function pitcherPitchCount(row) {
        var outs = Number(row.outs || 0);
        var pitches = clamp(Math.round(outs * 4.1 + Number(row.h || 0) * 4.6 + Number(row.bb || 0) * 5.2 + Number(row.so || 0) * 1.8), 8, 130);
        var strikes = clamp(Math.round(pitches * clamp(0.61 + Number(row.so || 0) * 0.008 - Number(row.bb || 0) * 0.018, 0.52, 0.71)), 4, pitches);
        return { pitches: pitches, strikes: strikes };
    }
    function teamSummaryStats(line, sidePlayers, random) {
        var batters = (sidePlayers && sidePlayers.batters) || [];
        var pitchers = (sidePlayers && sidePlayers.pitchers) || [];
        var walks = sum(batters.map(function (row) { return row.bb; }));
        var strikeouts = sum(batters.map(function (row) { return row.so; }));
        var homeRuns = sum(batters.map(function (row) { return row.hr || 0; }));
        var rbi = sum(batters.map(function (row) { return row.rbi; }));
        var hitsMinusHr = Math.max(0, line.hits - homeRuns);
        var doubles = clamp(Math.round(line.hits * 0.20), 0, hitsMinusHr);
        var triples = clamp(Math.round(line.hits * 0.03), 0, Math.max(0, hitsMinusHr - doubles));
        var singles = Math.max(0, hitsMinusHr - doubles - triples);
        var totalBases = singles + doubles * 2 + triples * 3 + homeRuns * 4;
        var twoOutRbi = clamp(Math.round(rbi * 0.4), 0, rbi);
        var lispLeft2Out = clamp(Math.round(line.hits * 0.12) + 1, 0, 5);
        var gidp = clamp(Math.round(line.hits / 6), 0, 3);
        var rispChances = clamp(Math.round(line.hits * 0.5) + 2, 1, 14);
        var rispHits = clamp(Math.round(line.runs * 0.45), 0, rispChances);
        var stolenBases = clamp(Math.round((line.hits + walks) * 0.06), 0, 3);
        var caughtStealing = stolenBases > 1 && random() < 0.5 ? 1 : 0;
        var pickoffs = random() < 0.12 ? 1 : 0;
        var outfieldAssists = random() < 0.18 ? 1 : 0;
        var dp = clamp(Math.round((27 - line.runs) / 18) + (random() < 0.4 ? 1 : 0), 0, 3);
        var leftOnBase = clamp(line.hits + walks - line.runs - caughtStealing - gidp, 0, 14);
        var totalPitches = 0;
        var totalStrikes = 0;
        pitchers.forEach(function (row) {
            var pc = pitcherPitchCount(row);
            totalPitches += pc.pitches;
            totalStrikes += pc.strikes;
        });
        return {
            doubles: doubles, triples: triples, homeRuns: homeRuns, rbi: rbi, walks: walks, strikeouts: strikeouts,
            stolenBases: stolenBases, caughtStealing: caughtStealing, leftOnBase: leftOnBase,
            totalPitches: totalPitches, totalStrikes: totalStrikes,
            hits: line.hits, runs: line.runs, errors: line.errors,
            totalBases: totalBases, twoOutRbi: twoOutRbi, lispLeft2Out: lispLeft2Out, gidp: gidp,
            rispText: rispHits + '-for-' + rispChances, pickoffs: pickoffs, outfieldAssists: outfieldAssists, dp: dp
        };
    }
    function assignLineupPositions(rows) {
        var REQUIRED = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
        var used = {};
        var assigned = [];
        var leftover = [];
        rows.slice(0, 9).forEach(function (row, index) {
            var pos = String(row.rawPos || '').toUpperCase();
            if (REQUIRED.indexOf(pos) !== -1 && !used[pos]) {
                used[pos] = true;
                assigned[index] = pos;
            } else {
                assigned[index] = null;
                leftover.push(index);
            }
        });
        var remaining = REQUIRED.filter(function (pos) { return !used[pos]; });
        leftover.forEach(function (index, order) {
            assigned[index] = remaining[order] || REQUIRED[order];
        });
        return assigned;
    }
    // Pitcher decisions (W/L/SV). ctx = { walkOff, extra, isHome }.
    // PITCHER_DECISIONS_20260628: handle walk-offs and extra-inning games the way the
    // official rules do, instead of always crediting the starter the win and the last
    // arm a save. Walk-off: the WINNING team's last pitcher (in when his team won it)
    // gets the W and NO save is awarded; the LOSING team's last pitcher (gave up the
    // walk-off) takes the L. Any extra-inning game: the starter can never be the winner
    // (the score was tied when he left), so the W goes to the reliever of record before
    // the final lead and the finisher can earn the save. Regulation: starter wins with
    // 5+ IP, else the bridge reliever; closer saves on a <=3-run lead or 3-inning finish.
    // DECISION_RECONSTRUCTION_20260727: rows only carries each pitcher's AGGREGATE
    // line (outs/r/enterMargin), not when in the game's actual timeline his team
    // took the lead - so the old heuristic below ("first reliever used" for the
    // win, "always the starter" for a non-walkoff loss) could credit a pitcher who
    // was long gone before the decisive run. evSimGame now reconstructs this live
    // (see marginLog/apLog/hpLog there) and passes the real pitcher's name through
    // ctx.derivedWinPitcherName/derivedLosePitcherName for regulation, non-walkoff
    // games. findRowByName resolves that name back to a row (names carry a
    // "(LHP)"/"(RHP)" suffix in the row but not in the derived name, so a prefix
    // match is used). Falls back to the old heuristic when no derivation exists
    // (extras, walk-offs - both already have their own correct rules) or the
    // derived pitcher can't be resolved to a row.
    function findRowByName(rows, name) {
        if (!name) return -1;
        for (var i = 0; i < rows.length; i++) { if (rows[i].name && rows[i].name.indexOf(name) === 0) return i; }
        return -1;
    }
    function pitcherDecisions(rows, isWinner, margin, ctx) {
        var labels = (rows || []).map(function () { return ''; });
        if (!rows || !rows.length) return { labels: labels, blownSaves: [] };
        ctx = ctx || {};
        var last = rows.length - 1;
        var m = Number.isFinite(margin) ? margin : 1;
        if (isWinner) {
            if (ctx.walkOff && ctx.isHome) {
                labels[last] = 'W';
            } else {
                var wIdx;
                var derivedWinIdx = findRowByName(rows, ctx.derivedWinPitcherName);
                // A derived starter still has to clear the real 5-IP win-eligibility
                // rule; if he doesn't, fall through to the outs-based heuristic below
                // rather than crediting an ineligible starter.
                if (derivedWinIdx >= 0 && !(derivedWinIdx === 0 && Number(rows[0].outs || 0) < 15)) {
                    wIdx = derivedWinIdx;
                } else if (ctx.extra) {
                    wIdx = last >= 2 ? last - 1 : (rows.length > 1 ? 1 : 0);
                } else {
                    wIdx = Number(rows[0].outs || 0) >= 15 ? 0 : (rows.length > 1 ? 1 : 0);
                }
                labels[wIdx] = 'W';
                if (rows.length > 1 && last !== wIdx) {
                    var closerRow = rows[last];
                    var longFinish = Number(closerRow.outs || 0) >= 9;
                    // SAVE_ENTRY_MARGIN_FIX_20260725: save eligibility (outside the
                    // long-finish exemption, which is legitimately margin-independent)
                    // must be judged by the lead when the closer ENTERED, not the
                    // final score. The old check used the FINAL margin `m`, so a
                    // reliever who entered up 6 and allowed 4 runs (down to a 2-run
                    // final margin) still "protected a 1-3 run lead" by the numbers at
                    // the final buzzer - not a real save situation, and not what
                    // actually happened. Falls back to the final margin only when
                    // enterMargin wasn't tracked (a mid-inning emergency entry has no
                    // tracked margin; same fallback the HOLD rule above documents).
                    var saveMargin = closerRow.enterMargin != null ? closerRow.enterMargin : m;
                    if (longFinish || (saveMargin >= 1 && saveMargin <= 3)) labels[last] = 'SV';
                }
            }
        } else {
            // LOSS_EXTRA_INNINGS_FIX_20260727: the win side already excludes the
            // starter from ever taking a decision in extras (ctx.extra above); this
            // side had no equivalent check and always pinned the loss on rows[0]
            // (the starter) outside a walk-off - wrong whenever the bullpen actually
            // held a tie into extras and a RELIEVER gave up the deciding run.
            var derivedLoseIdx = findRowByName(rows, ctx.derivedLosePitcherName);
            // DECISIONS_FROM_EVENTS_20261031: a derived name is the pitcher charged
            // with the go-ahead run, which on a walk-off can be the man who left
            // the winning runner on base, so it is read first.
            if (derivedLoseIdx >= 0) {
                labels[derivedLoseIdx] = 'L';
            } else if (ctx.walkOff && !ctx.isHome) {
                labels[last] = 'L';
            } else if (derivedLoseIdx >= 0) {
                labels[derivedLoseIdx] = 'L';
            } else if (ctx.extra) {
                labels[last] = 'L';
            } else {
                labels[0] = 'L';
            }
        }
        // HOLD_20260725: any reliever who (a) didn't get the W/L/SV, (b) entered
        // with his team leading by 1-3 runs (the simplified save-situation
        // criterion the SV logic above already uses), (c) recorded at least one
        // out, and (d) allowed FEWER runs than the lead he inherited (a proxy for
        // "left the game with his team still in front" - the real rule is about
        // not relinquishing the lead during his own stint, which needs point-in-
        // time score tracking the engine doesn't keep; runs-allowed-vs-inherited-
        // margin is the closest derivable approximation). Only rows carrying
        // enterMargin (set by evDefPitcher at natural inning-boundary hand-offs)
        // are eligible - a mid-inning emergency entry has no tracked margin and
        // is correctly never credited a hold under this rule.
        rows.forEach(function (row, i) {
            if (labels[i] !== '' || i === 0) return;
            var em = row.enterMargin;
            if (em == null || em < 1 || em > 3) return;
            if (!(Number(row.outs || 0) >= 1)) return;
            if (Number(row.r || 0) >= em) return;
            labels[i] = 'HLD';
        });
        // BLOWN_SAVE_20260727: a reliever (never the starter, row 0) who ENTERED a
        // real save situation (the same 1-3 run enterMargin criterion the SV/HOLD
        // logic above already uses) and then allowed runs equal to or exceeding
        // that margin - i.e. surrendered the lead he was protecting - is charged a
        // blown save. This is INDEPENDENT of W/L/SV/HLD (a pitcher can blow the
        // save and still get the win if his team retakes the lead while he's still
        // in, or the loss, or neither) - tracked as a separate parallel array
        // rather than overloading `labels`, so existing W/L/SV/HLD equality checks
        // elsewhere are unaffected. Note this is exactly the population the HOLD
        // rule above excludes via its own `r >= em` guard - the two are already
        // mutually exclusive by construction, matching the real rule (a stint
        // cannot be both a hold and a blown save).
        var blownSaves = rows.map(function () { return false; });
        rows.forEach(function (row, i) {
            if (i === 0) return;
            var em = row.enterMargin;
            if (em == null || em < 1 || em > 3) return;
            if (!(Number(row.outs || 0) >= 1)) return;
            if (Number(row.r || 0) >= em) blownSaves[i] = true;
        });
        return { labels: labels, blownSaves: blownSaves };
    }
    // =========================================================================
    // Plate-appearance Monte Carlo engine. Box scores are simulated bottom-up,
    // one PA at a time, from per-batter outcome vectors combined with the actual
    // pitcher via the odds-ratio (log5) method, then advanced through a base/out
    // state machine. Lineup run output is anchored to the expected-run model
    // (which already folds in park, weather, pitcher, records, injuries, market),
    // so team totals stay MLB-accurate while the box score, win %, and run
    // distribution emerge from real events. Calibration (league-average inputs):
    // ~4.4 R/G, ~.245 AVG, K% ~23%, BB% ~9%, HR/G ~1.2, shutout ~13%.
    var EV_LEAGUE = { bb: 0.085, so: 0.225, hr: 0.030, b3: 0.004, b2: 0.046, b1: 0.148, out: 0.462 };
    var EV_LW = { b1: 0.47, b2: 0.78, b3: 1.05, hr: 1.40, bb: 0.32, out: -0.105 };
    var EV_PA_PER_GAME = 38.2;
    var EV_BF_PER_IP = 4.30;
    var EV_SLOT_OPS_MULT = [1.04, 1.08, 1.13, 1.15, 1.05, 0.98, 0.92, 0.86, 0.80];
    // Home-field run-environment split (Layer 3).
    //
    // The GAP between these two is what produces home-field advantage, and it is
    // deliberately larger than the real difference in runs scored (about +0.05 a
    // game across 2024-2026). It has to be: a home club batting last skips the
    // bottom of the ninth whenever it is already ahead, so it banks wins without
    // banking the runs, and a pure run-differential model needs a wider run gap
    // to reproduce the same win rate.
    //
    // The SUM is a different question, and it used to be wrong. These summed to
    // +0.32, described in this comment as leaving the total run environment
    // unchanged, which is not what adding 0.32 runs to a 8.90-run baseline does.
    // Every simulated game carried an extra third of a run. Measured against the
    // league on 2026-08-26: MLB is playing to 8.94 runs a game (8.89 in 2025,
    // 8.78 in 2024) while the engine's own validator realised 9.44.
    //
    // The gap is preserved to the hundredth, so home win rate is untouched; the
    // pair is simply re-centred on zero so it stops inflating the total.
    var HOME_FIELD_AWAY_BONUS = -0.19;
    var HOME_FIELD_HOME_BONUS = 0.17;
    function evNormalize(v) {
        var s = v.bb + v.so + v.hr + v.b3 + v.b2 + v.b1 + v.out;
        if (!(s > 0)) return Object.assign({}, EV_LEAGUE);
        return { bb: v.bb / s, so: v.so / s, hr: v.hr / s, b3: v.b3 / s, b2: v.b2 / s, b1: v.b1 / s, out: v.out / s };
    }
    function evLwRuns(v) {
        return EV_PA_PER_GAME * (EV_LW.b1 * v.b1 + EV_LW.b2 * v.b2 + EV_LW.b3 * v.b3 + EV_LW.hr * v.hr + EV_LW.bb * v.bb + EV_LW.out * (v.out + v.so));
    }
    // projected rates already average over a start: keep the shape of the times through effect, mean 1 over 22 batters
    // MLB_TTO_FIT_20261226: refit on every regular season plate appearance against a starter,
    // 2022-24 (about 316,000), each season scored on the other two. Relief arms keep the old table.
    function nrTtoFit(n) {
        return n <= 1 ? { so: 1.141, hr: 0.946, hit: 0.961, bb: 1.034 } : n === 2 ? { so: 1, hr: 1, hit: 1, bb: 1 } : { so: 0.953, hr: 1.074, hit: 1.038, bb: 1.014 };
    }
    function nrTto(p, n) {
        if (!nrOf() || p.role !== 'SP') return evTtoMultipliers(n);
        var m = nrTtoFit(n), a = nrTtoFit(1), b = nrTtoFit(2), c = nrTtoFit(3), o = {};
        for (var k in m) o[k] = m[k] * 22 / (9 * a[k] + 9 * b[k] + 4 * c[k]);
        return o;
    }
    // measured runner movement, 2022-24: key = outs before + bases occupied (bit 1 = first), value = [bases after, lead runner first, 4 = scores; share]
    var BR_T = {"go":{"01":[["1",0.6295],["2",0.3705]],"02":[["3",0.606],["2",0.394]],"03":[["31",0.5284],["32",0.3657],["21",0.0858],["41",0.0126],["42",0.0076]],"04":[["3",0.6975],["4",0.3025]],"05":[["41",0.4611],["42",0.2246],["31",0.2066],["32",0.1078]],"06":[["32",0.563],["43",0.2988],["42",0.1383]],"07":[["321",0.3509],["431",0.3509],["432",0.2175],["421",0.0596],["441",0.0211]],"11":[["1",0.5808],["2",0.4143],["3",0.0049]],"12":[["3",0.6375],["2",0.3625]],"13":[["31",0.5163],["32",0.3866],["21",0.0705],["41",0.018],["42",0.0086]],"14":[["3",0.6394],["4",0.3606]],"15":[["41",0.4919],["42",0.3016],["31",0.1339],["32",0.0645],["43",0.0081]],"16":[["32",0.4467],["43",0.3995],["42",0.1489],["44",0.005]],"17":[["431",0.411],["432",0.2862],["321",0.2367],["421",0.0275],["442",0.022],["441",0.0165]]},"dp":{"03":[["3",0.9071],["2",0.0929]],"05":[["4",0.9432],["3",0.0568]],"07":[["43",0.6726],["32",0.3036],["42",0.0238]]},"ao":{"01":[["1",0.9804],["2",0.0196]],"02":[["2",0.7061],["3",0.2939]],"03":[["21",0.7106],["31",0.2379],["32",0.0515]],"04":[["3",1.0]],"05":[["31",0.9545],["32",0.0455]],"06":[["32",1.0]],"07":[["321",1.0]],"11":[["1",0.99],["2",0.01]],"12":[["2",0.8156],["3",0.1844]],"13":[["21",0.8],["31",0.1791],["32",0.0209]],"14":[["3",1.0]],"15":[["31",0.9876],["32",0.0124]],"16":[["32",1.0]],"17":[["321",1.0]]},"sf":{"04":[["4",1.0]],"05":[["41",0.878],["42",0.1138],["43",0.0081]],"06":[["43",0.6026],["42",0.3931],["44",0.0042]],"07":[["421",0.4407],["431",0.4259],["432",0.1334]],"14":[["4",1.0]],"15":[["41",0.8666],["42",0.1334]],"16":[["43",0.508],["42",0.492]],"17":[["421",0.544],["431",0.3254],["432",0.1305]]}};
    var BR_K = {
        s2: [0.392, 0.520, 0.774], s2o: [0.017, 0.021, 0.044], s1: [0.266, 0.291, 0.386], s1o: [0.016, 0.021, 0.041], bat2: 0.068, stretch: 0.0099,
        d1: [0.278, 0.317, 0.535], d1o: [0.018, 0.024, 0.034], sf: [0.577, 0.601],
        gdp: { 1: 0.474, 3: 0.452, 5: 0.411, 7: 0.411 }, adp: { 1: 0.0476, 2: 0.0193, 3: 0.0402, 4: 0.0319, 5: 0.0558, 6: 0.0587, 7: 0.0519 },
        roe: 0.44, roe3: 0.947, roe2: [0.093, 0.504], roe1: 0.608, roeBat: 0.164, errHit: 0.018, errOut: 0.042, st2: 0.87, st3: 0.0187, ph: 0.75, ibb: 0.75,
        // outcome rates with nobody on / a man on first and second open / a man in scoring position, real against simulated, each averaging 1 over a game
        state: { bb: [0.964, 0.917, 1.154], so: [1.035, 0.921, 0.970], hr: [1.027, 1.006, 0.929], b3: [0.987, 1.031, 1.012], b2: [0.987, 1.031, 1.012], b1: [0.979, 1.083, 0.996] }
    };
    function brOf() { var R = nrOf(); return R && R.br ? BR_K : null; }
    // PROJECTED_RATES_20261207: the box score engine's player rates come from the daily table
    // built by scripts/build_mlb_rates.cjs (season to date, last season and the league, weighted
    // by sample). nrCur is set only while a matchup is being built or played, so the run targets
    // and the winner formula never read it. No table, or a historical club: the engine runs on
    // the season lines as before.
    var RATE_FEED_URL = '/static/data/mlb-rates.json';
    var RATE_SETTINGS = { lvl: .925, trim: { so: 0.98, bb: .97, hr: 0.97, hit: 1 }, lenk: { k: 0.4, b: 0.6, g: 5, l: 4, lo: 0.5 }, br: 1 };
    var rateFeed = null, rateFeedPromise = null, rateBat = null, nrCur = null;
    function setRateFeed(t) {
        var ok = t && t.v === 1 && t.lg && t.lg.so > 0.1 && t.lg.so < 0.35 && t.bat && t.pit && t.len && t.platoon;
        rateFeed = ok ? t : null; rateBat = null;
        if (!ok) return null;
        rateBat = {};
        Object.keys(t.bat).forEach(function (id) { var b = t.bat[id]; rateBat[id] = { side: b[0], so: b[1], bb: b[2], hr: b[3], b3: b[4], b2: b[5], b1: b[6] }; });
        return rateFeed;
    }
    function fetchRateFeed() {
        if (rateFeed) return Promise.resolve(rateFeed);
        if (!rateFeedPromise) {
            rateFeedPromise = fetchJson(RATE_FEED_URL + '?d=' + new Date().toISOString().slice(0, 10), { cache: 'default' })
                .then(setRateFeed).catch(function () { rateFeedPromise = null; return null; });
        }
        return rateFeedPromise;
    }
    // Expected outs for a starter: his own projection, the home edge, and the days since his last
    // start. Fewer than three days means he is not really due to pitch, so it reads as normal rest.
    function rateStarterLength(id, isHome, day) {
        var L = rateFeed.len, p = rateFeed.pit[id], n = p ? p[8] : L.none, last = p && p[9];
        if (labNeutral) n += L.home / 2; else if (isHome) n += L.home;
        if (last) {
            var rest = Math.round((Date.parse(day) - Date.parse(last)) / 864e5);
            if (rest >= 3 && rest <= 4) n += L.r4; else if (rest >= 100) n += L.off; else if (rest >= 12) n += L.lay;
        }
        return clamp(n, 3, 21);
    }
    function ratesForMatchup(away, home, awayPitcher, homePitcher, postseason) {
        if (typeof window !== 'undefined' && window.TMR_MLB_RATES !== undefined) return window.TMR_MLB_RATES || null;
        if (!rateFeed || !away || !home || away.era !== 'current' || home.era !== 'current') return null;
        var lg = rateFeed.lg, day = new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10);
        var R = {
            through: rateFeed.through || null, day: day, bat: rateBat, pit: {}, lg: { so: lg.so, bb: lg.bb, hr: lg.hr }, lgp: { so: lg.so, bb: lg.bb, hr: lg.hr, hitFactor: 1 }, batLg: lg,
            platoon: rateFeed.platoon, trim: RATE_SETTINGS.trim, lvl: RATE_SETTINGS.lvl, lenk: RATE_SETTINGS.lenk, br: RATE_SETTINGS.br, len: postseason ? null : {}
        };
        var sp = {};
        [[awayPitcher, false], [homePitcher, true]].forEach(function (x) {
            var id = x[0] && x[0].mlbId; if (!id) return;
            sp[id] = true; if (R.len) R.len[id] = rateStarterLength(id, x[1], day);
        });
        Object.keys(rateFeed.pit).forEach(function (id) {
            var p = rateFeed.pit[id], o = sp[id] ? 0 : 4;
            R.pit[id] = { so: p[o], bb: p[o + 1], hr: p[o + 2], hitFactor: p[o + 3] };
        });
        return R;
    }
    // MLB_TOTALS_20261207: expected total runs of both clubs together, from the same daily table
    // (scripts/mlb_total_model.cjs): club scoring, starters, bullpen and its recent work, fielding,
    // lineup, ballpark, posted weather. No sportsbook number. Returns null when the table is not
    // loaded or either side is not a current club. The weather terms were fitted on MLB's own
    // wording ("13 mph, Out To CF"), so any other source uses the fit without weather.
    function expectedTotal(away, home, awayPitcher, homePitcher, opts) {
        var F = rateFeed && rateFeed.tot;
        if (!F || (typeof window !== 'undefined' && window.TMR_MLB_RATES !== undefined) || !away || !home || away.era !== 'current' || home.era !== 'current') return null;
        var A = F.team[MLB_TEAM_IDS[away.abbreviation]], H = F.team[MLB_TEAM_IDS[home.abbreviation]];
        if (!A || !H || A === H) return null;
        var a = F.pit[awayPitcher && awayPitcher.mlbId] || F.none, h = F.pit[homePitcher && homePitcher.mlbId] || F.none;
        var sched = state.liveContext.todaySchedule, found = !opts.skipTodayWeather && sched ? todaysGameForTeam(sched.games, home) : null;
        var g = found && found.side === 'home' && String(found.game.teams.away.team.id) === String(MLB_TEAM_IDS[away.abbreviation]) ? found.game : null;
        var venue = g && g.venue && g.venue.id || H[6], w = g && g.weather, sky = String(w && w.condition || '');
        var wind = String(w && w.wind || ''), roof = /Dome|Roof/.test(sky), temp = w && w.temp != null && w.temp !== '' ? Number(w.temp) : NaN;
        var useWeather = roof || Number.isFinite(temp);
        var x = [
            A[0] + H[0], A[1] + H[1], A[4] + H[4], A[3] + H[3], A[5] + H[5],
            A[2] * (1 - a[3] / 27) + H[2] * (1 - h[3] / 27),
            (a[0] * a[3] + h[0] * h[3]) / 27, (a[1] * a[3] + h[1] * h[3]) / 27, a[2] + h[2], a[3] + h[3],
            F.lgr, F.park[venue] || 0,
            g && g.dayNight ? (g.dayNight === 'day' ? 1 : 0) : F.day,
            opts.postseason || (g && /^[FDLW]$/.test(g.gameType)) ? 1 : 0, 0
        ];
        if (useWeather) {
            var mph = parseFloat(wind) || 0, dir = / Out /.test(wind) ? 1 : / In /.test(wind) ? -1 : 0;
            x = x.concat(roof ? [0, 0, 1] : [(temp - 72) / 10, mph / 10 * dir, 0]);
        }
        var c = useWeather ? F.wx : F.nowx, t = x.reduce(function (s, v, i) { return s + v * c[i + 1]; }, c[0]);
        return Number.isFinite(t) ? clamp(t, 5, 16) : null;
    }
    function nrOf() { return nrCur; }
    // projected batter vector against a pitcher hand ('L','R' or null)
    function nrBat(id, hand) {
        var R = nrOf(), b = R && id && R.bat[id];
        if (!b && R && id && R.batLg) { var lb = R.batLg; b = { side: batSideOf(id) || 'R', so: lb.so, bb: lb.bb, hr: lb.hr, b3: lb.b3, b2: lb.b2, b1: lb.b1 }; }
        if (!b) return null;
        var x = hand && R.platoon && R.platoon[b.side + hand] || null, v = {}, t = 0;
        ['bb', 'so', 'hr', 'b3', 'b2', 'b1'].forEach(function (k) { v[k] = b[k] * (x ? x[k] : 1); t += v[k]; });
        v.out = Math.max(0.1, 1 - t); return evNormalize(v);
    }
    function evBatterVector(s) {
        var paAb = (s && s.ab > 0 && s.pa > 0) ? s.ab / s.pa : 0.92;
        var bb = clamp(s && s.bbRate != null ? s.bbRate : EV_LEAGUE.bb, 0.02, 0.25);
        var so = clamp(s && s.kRate != null ? s.kRate : EV_LEAGUE.so, 0.05, 0.45);
        var hrPa = clamp((s && s.hrRate != null ? s.hrRate : 0.030) * paAb, 0.001, 0.10);
        var avg = s && s.avg != null ? s.avg : 0.245;
        var slg = s && s.slg != null ? s.slg : (avg + 0.155);
        var hitsPa = clamp(avg * paAb, 0.05, 0.42);
        var iso = Math.max(0, slg - avg);
        var nonHr = Math.max(0, hitsPa - hrPa);
        var xbNonHr = Math.max(0, iso * paAb - 3 * hrPa);
        var b3 = clamp((xbNonHr * 0.08) / (1 + 2 * 0.08), 0, nonHr * 0.4);
        var b2 = clamp(xbNonHr - 2 * b3, 0, nonHr);
        if (b2 + b3 > nonHr) { var sc = nonHr / (b2 + b3); b2 *= sc; b3 *= sc; }
        var b1 = Math.max(0, nonHr - b2 - b3);
        var out = Math.max(0.02, 1 - (bb + so + hrPa + b3 + b2 + b1));
        return evNormalize({ bb: bb, so: so, hr: hrPa, b3: b3, b2: b2, b1: b1, out: out });
    }
    function evSyntheticVector(teamOffense, slotIndex) {
        var teamFactor = clamp((teamOffense || 100) / 100, 0.8, 1.25);
        var combined = clamp(teamFactor * (EV_SLOT_OPS_MULT[slotIndex] || 0.9), 0.7, 1.4);
        return evBatterVector({
            avg: clamp(0.245 * Math.pow(combined, 0.55), 0.18, 0.33),
            slg: clamp((0.245 * Math.pow(combined, 0.55)) + 0.155 * combined, 0.30, 0.62),
            hrRate: clamp(0.030 * Math.pow(combined, 1.4), 0.005, 0.075),
            kRate: clamp(0.225 / Math.pow(combined, 0.45), 0.12, 0.34),
            bbRate: clamp(0.085 * Math.pow(combined, 0.5), 0.04, 0.16),
            ab: 0.92, pa: 1
        });
    }
    function evOdds(p) { p = clamp(p, 1e-4, 0.9999); return p / (1 - p); }
    function evFromOdds(o) { return o / (1 + o); }
    /**
     * A pitcher's real season earned run average, for the box row only.
     *
     * Read from the same cached statsapi line the simulation vector is built
     * from, so it is the player's actual season and not a figure derived from
     * one simulated game. Null when there is no cached line -- a synthetic team,
     * an offline gate, a arm with no season -- because a blank is honest and a
     * league-average ERA printed beside a real one is not.
     */
    function seasonEraOf(mlbId) {
        if (!mlbId) return null;
        var stat = cachedPlayerStat(mlbId, 'pitching');
        var era = stat && stat.era != null ? Number(stat.era) : null;
        return Number.isFinite(era) ? era : null;
    }

    function evPitcherVector(pitcher, fallbackQuality) {
        var nr = nrOf(); if (nr) return (pitcher && pitcher.mlbId && nr.pit[pitcher.mlbId]) || nr.lgp;
        var quality = Number(pitcher && pitcher.quality);
        if (!Number.isFinite(quality)) quality = Number.isFinite(fallbackQuality) ? fallbackQuality : 100;
        var k9, bb9, hr9;
        var stat = pitcher && pitcher.mlbId ? cachedPlayerStat(pitcher.mlbId, 'pitching') : null;
        var ip = stat ? ipStringToDecimal(stat.inningsPitched) : 0;
        if (stat && ip >= 10) {
            // PITCHER_TRUE_TALENT_20260629: regress each rate toward league by innings,
            // since in-season pitcher rates are noisy at different speeds (K stabilizes
            // fast, BB medium, HR slow). A starter with a few gopher-ball starts no longer
            // reads as a true gopher-baller — the box-score sim (and thus the win %) uses
            // true-talent rates. Synthetic teams (offline gate) have no stat -> unaffected.
            var rawK9 = Number(stat.strikeOuts || 0) / ip * 9;
            var rawBB9 = Number(stat.baseOnBalls || 0) / ip * 9;
            var rawHR9 = Number(stat.homeRuns || 0) / ip * 9;
            k9 = (ip * rawK9 + 25 * 8.6) / (ip + 25);
            bb9 = (ip * rawBB9 + 45 * 3.1) / (ip + 45);
            hr9 = (ip * rawHR9 + 90 * 1.16) / (ip + 90);
        } else {
            k9 = 8.6 + (quality - 100) * 0.10;
            bb9 = 3.1 - (quality - 100) * 0.03;
            hr9 = 1.15 - (quality - 100) * 0.012;
        }
        return {
            so: clamp((k9 / 9) / EV_BF_PER_IP, 0.05, 0.45),
            bb: clamp((bb9 / 9) / EV_BF_PER_IP, 0.02, 0.22),
            hr: clamp((hr9 / 9) / EV_BF_PER_IP, 0.004, 0.085),
            hitFactor: clamp(1 - (quality - 100) * 0.006, 0.78, 1.20)
        };
    }
    function evStaffVector(team, fromBullpen) {
        if (nrOf()) return nrOf().lgp;
        var live = fromBullpen ? teamLiveBullpenFactor(team) : null;
        var rating = fromBullpen ? (team && team.bullpen || 100) : (team && team.startingPitching || 100);
        var k9, bb9, hr9;
        if (live && Number.isFinite(live.meanK9)) {
            k9 = live.meanK9; bb9 = Number.isFinite(live.meanBb9) ? live.meanBb9 : 3.2; hr9 = Number.isFinite(live.meanHr9) ? live.meanHr9 : 1.1;
        } else {
            k9 = 8.6 + (rating - 100) * 0.09; bb9 = 3.2 - (rating - 100) * 0.02; hr9 = 1.15 - (rating - 100) * 0.011;
        }
        return {
            so: clamp((k9 / 9) / EV_BF_PER_IP, 0.05, 0.45),
            bb: clamp((bb9 / 9) / EV_BF_PER_IP, 0.02, 0.22),
            hr: clamp((hr9 / 9) / EV_BF_PER_IP, 0.004, 0.085),
            hitFactor: clamp(1 - (rating - 100) * 0.005, 0.80, 1.18)
        };
    }
    // K-rate trim (June 4, 2026 calibration vs real MLB 2025): the engine ran
    // K/team +0.6 hot (8.96 vs 8.36). Trim strikeouts and move the removed mass
    // to in-play outs so on-base/run rates stay anchored. Applied inside
    // evCombine so the anchor and live play see the same distribution.
    var EV_K_TRIM = 0.88;
    // K_TRIM_RECAL_20261030 (workloadV2 only, so the flag-off path is unchanged):
    // the 0.88 trim was fitted in June, before the plate appearance engine and
    // the pitching-management layer changed who faces whom. Measured 2026-10-30
    // on 700 real 2025-26 matchups x 4 games, real current rosters, same seeds:
    // 0.88 gave 7.78 K per team-game (20.2%) against a real 8.43 on the same
    // games; 0.95 gives 8.37 (21.7%), +0.59 [+0.51, +0.68], with runs, hits,
    // walks, homers and pitcher usage unchanged inside their 95% intervals.
    var EV_K_TRIM_V2 = 0.95;
    function evKTrim() { return workloadV2() ? EV_K_TRIM_V2 : EV_K_TRIM; }
    // log5/odds-ratio bias correction (Morey & Cohen 2015): the odds-ratio combine is the
    // correct standard for batter x pitcher matchups, but it is documented to OVER-skew at
    // probabilities far from .500. Walks (~0.085) and HR (~0.030) are low-base events, so
    // the raw combine over-predicts both for above-average inputs. A light shrink of the
    // combined rate toward league (only the portion ABOVE league) removes that skew while
    // leaving average matchups byte-identical. Walks are NO LONGER scaled by the run anchor
    // (see evScale), so this correction is the only walk adjustment and it is principled,
    // not a run-target hack.
    var EV_BB_BIAS = 1.0; // shrink the above-league walk excess (1.0 = raw log5)
    var EV_HR_BIAS = 0.92; // light same-direction shrink for the low-base HR combine
    // HIT_RATE_TRIM_20260725: hits/team ran +0.9-1.0 hot (audit measured ~9.4 vs
    // real 2025 MLB ~8.4-8.5, TeamRankings/Covers-sourced) - an UNGATED metric the
    // existing calibration harness computed internally but never printed or
    // targeted, so it drifted unnoticed while BB/HR/K (each independently bias-
    // corrected above) stayed on target. Unlike BB/HR, b1/b2/b3 are not run
    // through the log5 odds-ratio combine at all (just the batter's own rate x
    // the pitcher's hitFactor), so they never got a same-treatment correction.
    // Trimmed the same way EV_K_TRIM trims strikeouts (mass moved to `out`, so
    // on-base/run rates stay anchored - evAnchorFactor re-solves its own scale
    // against the now-smaller pre-anchor hit rate, so team RUNS stay targeted;
    // only the hit-vs-out composition underneath changes). This also directly
    // addresses the LOB overage (~7.7-8.3 vs real 6-7): fewer hits -> fewer
    // baserunners -> less left on base, without touching BB/HR/K/GIDP/errors.
    var EV_HIT_TRIM = 0.85;
    function evCombine(bv, pv) {
        var R = nrOf();
        if (R) {
            var q = function (k) { return evFromOdds(evOdds(bv[k]) * evOdds(pv[k]) / evOdds(R.lg[k])) * (R.trim ? R.trim[k] : 1); };
            var o = { bb: q('bb'), so: q('so'), hr: q('hr') }, h = pv.hitFactor * (R.trim ? R.trim.hit : 1);
            o.b3 = bv.b3 * h; o.b2 = bv.b2 * h; o.b1 = bv.b1 * h;
            o.out = Math.max(0.1, 1 - o.bb - o.so - o.hr - o.b3 - o.b2 - o.b1); return evNormalize(o);
        }
        function orc(b, p, l) { return evFromOdds(evOdds(b) * evOdds(p) / evOdds(l)); }
        function deskew(raw, league, k) { return raw > league ? league + (raw - league) * k : raw; }
        var hf = pv && pv.hitFactor != null ? pv.hitFactor : 1;
        var soRaw = orc(bv.so, pv.so, EV_LEAGUE.so);
        var soTrimmed = soRaw * evKTrim();
        var bbBase = clamp(deskew(orc(bv.bb, pv.bb, EV_LEAGUE.bb), EV_LEAGUE.bb, EV_BB_BIAS), 0.02, 0.150);
        var bb = bbBase * (workloadV2() ? 1.04 : 1);
        var hrUntrimmed = clamp(deskew(orc(bv.hr, pv.hr, EV_LEAGUE.hr), EV_LEAGUE.hr, EV_HR_BIAS), 0.004, 0.090);
        var hr = hrUntrimmed * (workloadV2() ? 0.95 : 1);
        var b3Raw = bv.b3 * hf, b2Raw = bv.b2 * hf, b1Raw = bv.b1 * hf;
        var b3T = b3Raw * EV_HIT_TRIM, b2T = b2Raw * EV_HIT_TRIM, b1T = b1Raw * EV_HIT_TRIM;
        return evNormalize({
            bb: bb,
            so: soTrimmed,
            hr: hr,
            b3: b3T, b2: b2T, b1: b1T,
            out: Math.max(0.02, bv.out) + (soRaw - soTrimmed) + (b3Raw - b3T) + (b2Raw - b2T) + (b1Raw - b1T) + (hrUntrimmed - hr) - (bb - bbBase)
        });
    }
    // ULTRA_REAL_20260628: the run anchor flexes a lineup to its target run level by
    // scaling HITS and POWER only — NOT walks. Walk rate is plate-discipline x pitcher
    // control (a stable matchup property from the log5 combine), not a run dial; the old
    // code scaled bb by f too, which inflated walks for high-scoring lineups (LAD/NYY ran
    // 6+ BB/gm). Holding bb fixed and moving all run-environment scaling onto BABIP/power
    // is how real base-out/linear-weights models behave and yields realistic walk totals
    // with no post-hoc compression hack. evAnchorFactor solves f over THIS function, so
    // the anchor automatically compensates through hits.
    function evScale(v, f) {
        // Walks track the run environment only PARTIALLY (~1/3 as much as hits): plate
        // discipline is mostly matchup-driven, so high-scoring lineups get there mainly
        // through hits/power. Scaling walks 0% (hits carry everything) inflated realized
        // batting averages ~.017; this split keeps walks realistic AND AVG honest.
        var bbF = 1 + (f - 1) * 0.35;
        var nv = { bb: v.bb * bbF, so: v.so, hr: v.hr * f, b3: v.b3 * f, b2: v.b2 * f, b1: v.b1 * f, out: v.out };
        var posOld = v.bb + v.hr + v.b3 + v.b2 + v.b1, posNew = nv.bb + nv.hr + nv.b3 + nv.b2 + nv.b1;
        nv.out = Math.max(0.02, v.out + (posOld - posNew));
        return evNormalize(nv);
    }
    /**
     * BATTED_BALL_20260827 -- was it on the ground or in the air?
     *
     * The engine resolves a plate appearance straight into an outcome: single,
     * double, home run, out. An out is an out, with no notion of how it was made,
     * and three things downstream pretend otherwise. A sacrifice fly fires on 25%
     * of outs with a runner on third whether the ball was a fly to right or a
     * chopper to short. A double play fires on 21% of outs with a man on first on
     * the same terms. Errors are one flat team rate regardless of where the ball
     * went. So a ground-ball hitter and a fly-ball hitter produce the same number
     * of double plays and the same number of sacrifice flies, which is not true of
     * any two real hitters.
     *
     * WHAT IS MEASURED AND WHAT IS NOT. The league feed carries groundOuts and
     * airOuts per player, for batters and pitchers both, so a man's tendency to put
     * the ball on the ground is real data. The split WITHIN air -- line drive,
     * fly ball, popup -- is not in the feed at any price, and neither is direction.
     * So this models exactly the one axis the data supports and does not invent the
     * others. There is no pull/centre/oppo term here because there is nothing
     * honest to build one from.
     *
     * NO-OP AT LEAGUE AVERAGE, BY CONSTRUCTION. The conditional rates are the old
     * flat rates divided by the league share of the batted-ball type they now
     * require. A batter and pitcher who are both exactly league average produce the
     * same marginal sacrifice-fly, double-play and error rates as before. Every
     * difference this layer makes therefore comes from real, measured, per-player
     * deviation -- it cannot smuggle in a recalibration.
     *
     * ITS OWN RANDOM STREAM. The classification draws from a stream derived from
     * the game seed but separate from the main one, so the plate-appearance
     * sequence is bit-for-bit unchanged and a before/after comparison stays paired.
     * With no table supplied nothing is drawn at all and the engine is identical.
     */
    var BB_ERROR_GROUND_SHARE = 0.62;  // share of fielding errors made on ground balls
    /** One player's measured ground-ball share, or null if he has none. */
    function bbShareOf(group, mlbId) {
        var t = bbTable();
        if (!t || !mlbId || !t[group] || !t[group].players) return null;
        var row = t[group].players[String(mlbId)];
        return row && Number.isFinite(row.gb) ? row.gb : null;
    }
    /**
     * PLAYER_TRUST_20260827 -- how much of a batter's own line to believe.
     *
     * The shipped rule is `pa / 250`, capped at 1: a batter with 250 plate
     * appearances is trusted COMPLETELY, with no regression toward league average
     * at all. For the job this rule was written for -- describing a player in the
     * season currently being played -- that is defensible. Used PREDICTIVELY it is
     * not, and the holdout says so plainly.
     *
     * Scoring 2024 with each club's actual lineup and each player's 2023 line
     * produced a WORSE forecast than ignoring the players entirely: Brier skill
     * -0.85% against +0.56% for the team-level model, calibration error 5.74%
     * against 4.75%, and a prediction spread 17% wider. That combination -- more
     * confident, no more accurate, worse calibrated -- is the signature of a model
     * trusting noise. A lineup of nine men who happened to have good seasons last
     * year gets rated as a juggernaut, because nothing pulls last year's line back
     * toward what a player actually is.
     *
     * So the strength is now a knob rather than a constant, and it can be swept on
     * calibration seasons and frozen before the holdout is touched. The shipped
     * behaviour is unchanged unless the override is set: same formula, same 250,
     * same cap.
     *
     * With the override set the shape changes to the Bayesian one, pa / (pa + K),
     * which never reaches full trust however long the season -- because a season is
     * a sample of a player, not the player.
     */
    function batterTrust(pa) {
        var k = (typeof window !== 'undefined' && Number(window.TMR_MLB_BATTER_PRIOR_PA)) || 0;
        var n = Number(pa) || 0;
        if (k > 0) return clamp(n / (n + k), 0.05, 0.95);
        return clamp(n / 250, 0.15, 1);
    }
    /**
     * WORKLOAD_V2_20260827 -- the starter workload model, measured.
     *
     * Against 400 real games with the actual lineups installed:
     *
     *                       real            simulated
     *   outs                15.11           16.92
     *   p10 / p50 / p90     9 / 15 / 21     12 / 18 / 23
     *   batters faced       21.09           23.86
     *   pitches p90         100             123
     *
     * Two separate faults. The outing-length clamp floored at 12 outs, which
     * deleted the short-start tail that real baseball has plenty of. And nothing
     * anywhere counted pitches: a simulated starter could throw 123, which almost
     * no modern manager allows, because the only thing that could pull him was an
     * out target set before the first pitch or a five-earned-run hook.
     *
     * Off by default. Turned on only by measurement.
     */
    function workloadV2() {
        return !!(typeof window !== 'undefined' && window.TMR_MLB_WORKLOAD_V2);
    }
    function bbTable() {
        return (typeof window !== 'undefined' && window.TMR_MLB_BB_TABLE) || null;
    }
    /** Odds-ratio combine, the same log5 shape the rest of the engine uses. */
    function bbGroundProb(batterGb, pitcherGb, leagueGb) {
        var b = clamp(batterGb, 0.05, 0.95);
        var p = clamp(pitcherGb, 0.05, 0.95);
        var l = clamp(leagueGb, 0.05, 0.95);
        var num = (b / (1 - b)) * (p / (1 - p)) / (l / (1 - l));
        return clamp(num / (1 + num), 0.10, 0.90);
    }
    function evApplyParkHr(v, hrFactor) {
        if (!hrFactor || hrFactor === 1) return v;
        return evNormalize({ bb: v.bb, so: v.so, hr: v.hr * hrFactor, b3: v.b3, b2: v.b2, b1: v.b1, out: v.out });
    }
    // SIM_WEATHER_20260726: same shape as evApplyParkHr, scaling bb instead of hr -
    // rain/cold grip and visibility issues raise walk rate a bounded amount.
    function evApplyWeatherBb(v, bbFactor) {
        if (!bbFactor || bbFactor === 1) return v;
        return evNormalize({ bb: v.bb * bbFactor, so: v.so, hr: v.hr, b3: v.b3, b2: v.b2, b1: v.b1, out: v.out });
    }
    function evBlend(v1, v2, w) {
        var k = ['bb', 'so', 'hr', 'b3', 'b2', 'b1', 'out'], o = {};
        k.forEach(function (key) { o[key] = v1[key] * w + v2[key] * (1 - w); });
        return evNormalize(o);
    }
    // Roughly league-average opposing pitcher (used to represent relief innings in
    // the run anchor, since combining a batter against a league pitcher returns the
    // batter's own rate).
    var EV_LEAGUE_PITCHER = { bb: EV_LEAGUE.bb, so: EV_LEAGUE.so, hr: EV_LEAGUE.hr, hitFactor: 1 };
    // Times-through-the-order multipliers, centered near the 2nd pass so the full
    // game stays mean-calibrated: a fresh pitcher misses more bats and yields fewer
    // homers; the 3rd time through the lineup he fades (the well-documented TTOP).
    function evTtoMultipliers(timesThrough) {
        if (timesThrough <= 1) return { so: 1.06, hr: 0.92, hit: 0.96 };
        if (timesThrough === 2) return { so: 1.0, hr: 1.0, hit: 1.0 };
        if (timesThrough === 3) return { so: 0.93, hr: 1.10, hit: 1.05 };
        return { so: 0.88, hr: 1.18, hit: 1.09 };
    }
    function evApplyTto(v, m) {
        if (!m) return v;
        return evNormalize({ bb: v.bb * (m.bb || 1), so: v.so * m.so, hr: v.hr * m.hr, b3: v.b3 * m.hit, b2: v.b2 * m.hit, b1: v.b1 * m.hit, out: Math.max(0.02, v.out) });
    }
    // Target-aware correction between the linear-weights anchor target and the
    // realized simulated mean. The engine tracks low/medium targets near unity but
    // compounds above ~4.4 R/G (high-OBP lineups rally more than linear weights
    // predict), so the correction shrinks as the target rises. Quadratic fit (~exact
    // across T=3.0-6.5) to the realized-vs-target curve measured by
    // scripts/validate-mlb-simulator.cjs; replaces the old fixed 0.985 that was
    // tuned only at ~4.4 and let lopsided matchups overshoot.
    function evAnchorTargetCorrection(t) {
        // June 4, 2026 rescale, re-measured twice against the harness:
        //   x0.969 after the game-rules pass (errors/K/placed runners) ran +3.2% hot;
        //   x1.003 after the event-sourced outputs pass (pickoffs + outfield-assist
        //   outs) ran -3.8% cold at x0.969 (4.28 vs 4.45 R/team). Interpolated from
        //   the two measured points; x1.024 after the GIDP-rate calibration (0.11 ->
        //   0.21) removed ~2.7% of runs (harness 4.35 vs 4.45 at x1.003). See
        //   scripts/validate-mlb-simulator.cjs and docs/mlb-simulator-calibration.md.
        //   Any layer that adds or removes baserunners/outs MUST re-measure this factor.
        return clamp((0.985 + 0.02752 * t - 0.006719 * t * t) * 1.024, 0.80, 1.0);
    }
    function evAnchorFactor(combinedVectors, targetRuns) {
        var t = clamp(targetRuns, 1.4, 11);
        // GAME_REALISM_20261030: with the baserunning fixes the engine turns more
        // baserunners into runs (runs per hit 0.525 -> 0.540, real 0.549), so the
        // run target needs fewer hits: hits per team-game 8.38 -> 8.29 (real 8.19),
        // runs 4.40 -> 4.48 (4.50), AVG .244 -> .243 (.244), OBP .317 (.317).
        var target = t * evAnchorTargetCorrection(t) * (workloadV2() ? 0.98 : 1) * ((nrOf() && nrOf().lvl) || 1);
        function runsAt(f) {
            var avg = { bb: 0, so: 0, hr: 0, b3: 0, b2: 0, b1: 0, out: 0 };
            combinedVectors.forEach(function (v) { var sv = evScale(v, f); for (var k in avg) avg[k] += sv[k] / combinedVectors.length; });
            return evLwRuns(avg);
        }
        var lo = 0.2, hi = 2.6;
        for (var i = 0; i < 30; i++) { var m = (lo + hi) / 2; if (runsAt(m) < target) lo = m; else hi = m; }
        return (lo + hi) / 2;
    }
    function evSample(v, random) {
        var r = random();
        if ((r -= v.bb) < 0) return 'bb';
        if ((r -= v.so) < 0) return 'so';
        if ((r -= v.hr) < 0) return 'hr';
        if ((r -= v.b3) < 0) return 'b3';
        if ((r -= v.b2) < 0) return 'b2';
        if ((r -= v.b1) < 0) return 'b1';
        return 'out';
    }
    function evNewBat() { return { pa: 0, ab: 0, h: 0, b1: 0, b2: 0, b3: 0, hr: 0, bb: 0, ibb: 0, so: 0, r: 0, rbi: 0, sb: 0, cs: 0, sf: 0, sac: 0, hbp: 0, gidp: 0, lob: 0, ci: 0 }; }
    function evNewPit() { return { outs: 0, h: 0, bb: 0, ibb: 0, so: 0, hr: 0, hbp: 0, r: 0, er: 0, bf: 0, pitches: 0, strikes: 0, fps: 0, whiff: 0, gb: 0, fb: 0, ir: 0, irs: 0, wp: 0, bk: 0 }; }
    // HBP_SHARE_20260703: hit-by-pitch is carved from the calibrated free-pass rate
    // (identical base state to a walk), so run scoring / win probability are byte-
    // unchanged; only the free pass's LABEL changes. ~0.13 of walks -> ~0.42 HBP/team-
    // game (real MLB 2025 ~0.40), leaving BB ~2.8/team (well within the validator tol).
    // GAME_REALISM_20261030: 0.13 gave 0.456 HBP a team-game against a real 0.395.
    var EV_HBP_SHARE = 0.115;
    // Build per-team lineup (anchored batter vectors + display rows) and staff.
    function evBuildSide(team, oppPitcher, ownStarter, targetRuns, rosterContext, parkHr, simWeather, parkHrByHand, postseasonOpts) {
        var roster = rosterForTeam(team, rosterContext);
        var oppHand = oppPitcher && oppPitcher.mlbId ? pitchHandOf(oppPitcher.mlbId) : null;
        var slotStats = roster ? rosterBatterSlotStats(roster, oppHand) : [];
        // PLATOON_VS_RELIEVER_20260623: also resolve each batter's vs-LHP and vs-RHP
        // split vectors. baseVec stays built vs the opposing STARTER's hand (so the
        // ~72% starter share is byte-identical to before), but evPlayHalf swaps to the
        // correct platoon split when a reliever of a different hand enters. Both fall
        // back to baseVec when a batter has no usable split, so synthetic/no-split
        // teams and the offline harness are completely unchanged.
        var slotStatsL = roster ? rosterBatterSlotStats(roster, 'L') : [];
        var slotStatsR = roster ? rosterBatterSlotStats(roster, 'R') : [];
        var names = roster ? rosterNamesForBatters(roster) : [];
        var oppVec = evPitcherVector(oppPitcher, 100);
        var lineup = [];
        for (var i = 0; i < 9; i++) {
            var s = slotStats[i];
            var baseVec = nrBat(s && s.mlbId, oppHand) || ((s && s.real) ? evBatterVector(s) : evSyntheticVector(team && team.offense, i));
            var sL = slotStatsL[i], sR = slotStatsR[i];
            var baseVecVsL = nrBat(s && s.mlbId, 'L') || ((sL && sL.real) ? evBatterVector(sL) : baseVec);
            var baseVecVsR = nrBat(s && s.mlbId, 'R') || ((sR && sR.real) ? evBatterVector(sR) : baseVec);
            var plainName = (s && s.name) || (names[i] ? names[i].replace(/\s*\([^)]*\)\s*$/, '') : '');
            var rawPos = (s && s.position) || ((names[i] || '').match(/\(([A-Z0-9]+)\)\s*$/) || [null, ''])[1];
            lineup.push({
                pid: (s && s.mlbId) ? ('id' + s.mlbId) : ('sl' + i + '_' + normalizeName(plainName || ('slot' + i))),
                baseVec: baseVec,
                baseVecVsL: baseVecVsL,
                baseVecVsR: baseVecVsR,
                playerName: plainName,
                name: (s && s.name && (s.position ? s.name + ' (' + s.position + ')' : s.name)) || names[i] || '',
                rawPos: rawPos,
                realAvg: (s && s.real && s.realAvgRaw != null) ? s.realAvgRaw : null,
                realOps: (s && s.real && s.realOpsRaw != null) ? s.realOpsRaw : null,
                realSlg: (s && s.real && s.realSlgRaw != null) ? s.realSlgRaw : null,
                realObp: (s && s.real && s.realObpRaw != null) ? s.realObpRaw : null,
                statSource: (s && s.real) ? ((s.statSource === 'split' && s.vsHand ? ('Real ' + seasonYear() + ' vs ' + s.vsHand + 'HP') : ('Real ' + seasonYear() + ' season')) + ' OPS ' + Number(s.realOpsRaw != null ? s.realOpsRaw : s.ops).toFixed(3)) : null,
                sbRawRate: (s && s.sbRawRate != null) ? s.sbRawRate : null,
                stealSucc: (s && s.stealSucc != null) ? s.stealSucc : null,
                // BATTED_BALL_20260827: his own measured ground-ball share, or null
                // when he has no measured one -- never a stand-in.
                gbShare: bbShareOf('batters', s && s.mlbId),
                acc: evNewBat()
            });
        }
        // PER_PLAYER_STEALS_20260629: distribute the calibrated team steal rate by each
        // runner's real attempt rate, so fast players run often and sluggers almost never,
        // while the lineup mean stays at the team baseline (SB total unchanged). Players
        // with no real SB sample fall back to the league raw rate.
        var LG_SB_RAW = 0.075, TEAM_BASE_STEAL = 0.10;
        var rawRates = lineup.map(function (b) { return b.sbRawRate != null ? b.sbRawRate : LG_SB_RAW; });
        var rawMean = rawRates.reduce(function (a, c) { return a + c; }, 0) / (rawRates.length || 1);
        var stealScale = rawMean > 0 ? TEAM_BASE_STEAL / rawMean : 1;
        lineup.forEach(function (b, i) {
            b.stealRate = clamp(rawRates[i] * stealScale, 0, 0.5);
            b.stealSuccess = b.stealSucc != null ? b.stealSucc : 0.78;
            // SPEED_BASERUNNING_20260629: extra-base advancement multiplier from real
            // steal-attempt rate (a clean speed proxy), centered on the league runner
            // (0.075 -> 1.0) so the league-MEAN advancement is unchanged (calibration-
            // neutral) while burners take the extra base more and sluggers less.
            b.speed = clamp(1.0 + ((b.sbRawRate != null ? b.sbRawRate : LG_SB_RAW) - LG_SB_RAW) * 2.4, 0.82, 1.30);
        });
        // Anchor against a starter/bullpen blend (~72% of PAs face the opposing
        // starter, ~28% the bullpen, approximated as a league-average arm) with the
        // park HR effect baked in, so the calibrated mean reflects the real game mix
        // instead of assuming the starter pitches all nine innings.
        // PLATOON_VS_RELIEVER_20260623: the starter share uses the vs-starter-hand
        // split (baseVec), but the bullpen share faces a HAND MIX (league-typical
        // ~70% RHP / 30% LHP). Lineups are platoon-stacked vs the starter, so anchoring
        // the relief share on baseVec (the platoon-advantaged split) overstated offense
        // and left realized runs ~0.3-0.5 below target once opposite-hand relievers
        // entered at PA time. Anchoring the relief term on the batter's hand-blended
        // split makes the calibrated target match what evPlayHalf actually simulates.
        var combinedForAnchor = lineup.map(function (b) {
            // The weather's extra walks belong in the anchor, like its carry: they are applied to
            // every plate appearance later, and left out here they added runs nobody asked for.
            var wxBb = (simWeather && simWeather.bb) || 1;
            var vsStarter = evApplyWeatherBb(evApplyParkHr(evCombine(b.baseVec, oppVec), parkHr), wxBb);
            var reliefBat = evBlend(b.baseVecVsR, b.baseVecVsL, 0.70);
            var vsLeague = evApplyWeatherBb(evApplyParkHr(evCombine(reliefBat, nrOf() ? nrOf().lgp : EV_LEAGUE_PITCHER), parkHr), wxBb);
            return evBlend(vsStarter, vsLeague, 0.72);
        });
        var anchorFactor = evAnchorFactor(combinedForAnchor, targetRuns);
        // pitching staff: own starter (faces opponent) -> set up -> closer
        var staffNames = roster ? rosterNamesForPitchers(roster, ownStarter) : (ownStarter && ownStarter.name ? [ownStarter.name] : []);
        var starterVec = evPitcherVector(ownStarter, 100);
        var penVec = evStaffVector(team, true);
        var starterOutsInfo = evStarterOuts(ownStarter, team);
        var spPitchLimit = evStarterPitchLimit(ownStarter);
        var starterOuts = starterOutsInfo.outs;
        var isOpenerGame = starterOutsInfo.isOpener;
        // POSTSEASON_MODE_20261001: the starter leash. In October managers go to
        // the bullpen earlier than in the regular season, and they trust an ace
        // longer than a back end starter. Modeling assumption (documented, not a
        // measured statistic): an ace (quality 112+) loses one out from his
        // expected length, a mid rotation arm two, a below average arm three, and
        // a starter on short rest (fewer than four days) loses three more.
        // An opener keeps his own short target. Gated on postseasonOpts, so the
        // regular season path never reaches this.
        if (postseasonOpts && !isOpenerGame) {
            var psQuality = Number(ownStarter && ownStarter.quality);
            if (!Number.isFinite(psQuality)) psQuality = 100;
            var psTrim = psQuality >= 112 ? 1 : (psQuality >= 100 ? 2 : 3);
            if (postseasonOpts.shortRest && postseasonOpts.shortRest[team && team.abbreviation]) psTrim += 3;
            starterOuts = clamp(starterOuts - psTrim, 9, 21);
        }
        // SIM_WEATHER_20260726: fatigue>1 (heat/cold/rain) shortens the expected
        // starter outing a bounded amount; re-clamped to the same 9-24 out range
        // evStarterOuts already uses, so this can never push a starter outside a
        // realistic length on its own. OPENER_BULLPEN_GAME_20260727: that 9-24
        // clamp would force a true opener's 3-9 out target back up past a full
        // inning-plus minimum, undoing the detection above - use the opener's own
        // narrower range instead when this is an opener game.
        if (simWeather && simWeather.fatigue && simWeather.fatigue !== 1) {
            starterOuts = isOpenerGame
                ? clamp(Math.round(starterOuts / simWeather.fatigue), 3, 9)
                : clamp(Math.round(starterOuts / simWeather.fatigue), 9, 24);
        }
        // Multi-arm bullpen (Layer 2, June 22 2026): when verified reliever season
        // stats exist, sequence the real bridge -> setup -> closer, each with their
        // OWN K/BB/HR vector, real name, and handedness (when the profile is cached),
        // instead of one flat bucket. evActivePitcher reserves the closer for the 9th+
        // pocket and splits the bridge innings across the middle arms. Multi-inning
        // fatigue needs no separate term: the existing times-through-order penalty
        // already degrades any reliever left in to face the lineup again. Fail-open to
        // the prior 3-slot team-profile pen (RP + CL) when real arms are unavailable.
        var arms = evRelieverArms(roster, ownStarter, !!postseasonOpts, team);
        var pitchers = [
            { name: staffNames[0] || (ownStarter && ownStarter.name) || (team.abbreviation + ' SP'), vec: starterVec, acc: evNewPit(), role: 'SP', hand: ownStarter && ownStarter.mlbId ? pitchHandOf(ownStarter.mlbId) : null, gbShare: bbShareOf('pitchers', ownStarter && ownStarter.mlbId), seasonEra: seasonEraOf(ownStarter && ownStarter.mlbId), mlbId: (ownStarter && ownStarter.mlbId) || null }
        ];
        if (arms) {
            arms.ordered.forEach(function (a, idx) {
                // OPENER_BULLPEN_GAME_20260727: the arm right after a real opener is
                // the "bulk" reliever expected to cover the bulk of the game (a real
                // 4-6 IP role, not a normal 3-IP bridge man) - only the FIRST arm in
                // the sequence, so a true multi-inning bullpen day still hands off to
                // the normal setup/closer pockets afterward rather than every arm
                // getting an extended cap.
                var role = a === arms.closer ? 'CL' : (a === arms.setup ? 'SU' : (isOpenerGame && idx === 0 ? 'BULK' : 'RP'));
                pitchers.push({ name: a.name, vec: evPitcherVector({ mlbId: a.mlbId }, 100), acc: evNewPit(), role: role, hand: a.hand || null, gbShare: bbShareOf('pitchers', a.mlbId), seasonEra: seasonEraOf(a.mlbId), mlbId: a.mlbId || null });
            });
        } else if (workloadV2()) {
            // FAIL_OPEN_PEN_DEPTH_20261023: with no qualified reliever stats (every
            // historical club, or a current club whose feeds failed) the staff was
            // a starter, ONE middle arm and a closer, so the closer was the next
            // rung by the 6th: on 1,200 historical matchups 30% of closer outings
            // began before the 8th, 23% ran 7+ outs, and a position player pitched
            // in 16% of team-games. Same team-profile pen vector, but a real depth
            // of arms; unnamed arms are labeled as unnamed, never given invented
            // names. Named arms from the roster keep their names.
            var abbr = (team && team.abbreviation) || 'TEAM';
            var mids = [staffNames[3], staffNames[4], null].map(function (nm, i) { return nm || (abbr + ' bullpen arm ' + (i + 1)); });
            mids.forEach(function (nm, i) { pitchers.push({ name: nm, vec: penVec, acc: evNewPit(), role: isOpenerGame && i === 0 ? 'BULK' : 'RP' }); });
            pitchers.push({ name: staffNames[1] || (abbr + ' setup man'), vec: penVec, acc: evNewPit(), role: 'SU' });
            pitchers.push({ name: staffNames[2] || (abbr + ' CL'), vec: penVec, acc: evNewPit(), role: 'CL' });
        } else {
            pitchers.push({ name: staffNames[1] || (team.abbreviation + ' RP'), vec: penVec, acc: evNewPit(), role: isOpenerGame ? 'BULK' : 'RP' });
            pitchers.push({ name: staffNames[2] || (team.abbreviation + ' CL'), vec: penVec, acc: evNewPit(), role: 'CL' });
        }
        // TMR_ROSTER_STATE_20260723: the bench pool (verified reserves) is built once
        // here and only ever consumed in the displayed game. Empty for synthetic teams.
        var benchPool = roster ? evBuildBench(team, roster, parkHr) : [];
        if (postseasonOpts) pitchers.forEach(function (p) { p._postseason = true; });
        var builtSide = { pitchers: pitchers, team: team };
        evApplyBullpenLedger(builtSide, !!postseasonOpts);
        return {
            ledgerNote: builtSide.ledgerNote || null,
            reservePen: (arms && arms.reserve) || [],
            // POSTSEASON_MODE_20261001: null in the regular season; every engine
            // branch that reads it is skipped when it is null.
            postseason: postseasonOpts ? { round: postseasonOpts.round || null } : null,
            elimination: !!(postseasonOpts && postseasonOpts.elimination),
            team: team, lineup: lineup, benchPool: benchPool, anchorFactor: anchorFactor, pitchers: pitchers,
            starterOuts: starterOuts, spPitchLimit: spPitchLimit, isOpener: !!isOpenerGame, roster: roster, hasNamedLineup: !!(roster && roster.players && roster.players.length),
            // Error-rate calibration (June 4, 2026 vs real MLB 2025): engine ran
            // 0.31 errors/team vs real 0.504 — reach-on-error base raised to match.
            // ERROR_GAME_CAP_20260725: applied per-team-per-game in evPlayHalf via
            // defSide.gameErrors / ERROR_GAME_CAP, not here (this object is built once
            // per team, before any game is played).
            errRate: clamp(clamp(0.028 + (100 - (team && team.runPrevention || 100)) * 0.0006, 0.013, 0.055) * ((simWeather && simWeather.err) || 1), 0.016, 0.075),
            // DEFENSE_REALISM_20260727: two more places a fielding team's real
            // quality now moves the outcome, beyond the flat error rate and the
            // team-wide OAA run-scale (defenseRunAdjustment). No per-fielder
            // arm/range data is fetched by this engine (that would need a new
            // Statcast-per-player data pipeline, out of scope this pass) - both
            // factors use the same team.runPrevention rating errRate already
            // does, so a genuinely elite or poor defense moves both, not just
            // errors. armFactor scales DOWN extra-base-taking against a good
            // defense (suppresses the runner-speed-only advancement formulas by
            // up to 15%) and UP against a poor one; dpFactor mirrors that for
            // double-play conversion (a good middle infield actually turns more
            // of them, not the same flat rate regardless of who's fielding).
            armFactor: clamp(1 + (100 - (team && team.runPrevention || 100)) * 0.003, 0.85, 1.15),
            dpFactor: clamp(1 - (100 - (team && team.runPrevention || 100)) * 0.003, 0.85, 1.15),
            parkHr: parkHr || 1, parkHrByHand: parkHrByHand || null,
            simWeatherBb: (simWeather && simWeather.bb) || 1, stealRate: 0.10, stealSuccess: 0.78, sb: 0, cs: 0
        };
    }
    // Layer 1: choose real bullpen arms from verified roster + cached season stats.
    // Returns null (fail-open) unless two qualified relievers are available.
    // MLB_PEN_REST_20261226: how soon a reliever is likely to be used, from his days of rest.
    // 0 = 2 to 6 days (most likely), 1 = pitched yesterday or idle a week or more, 2 = worked
    // too hard in the last three days (the ledger calls him limited or unavailable).
    function evRestTier(w) {
        if (!w) return 1;
        if (w.availability !== 'available') return 2;
        return w.daysRest !== null && w.daysRest >= 2 && w.daysRest < 7 ? 0 : 1;
    }
    function evRelieverArms(roster, ownStarter, postseason, team) {
        var players = roster && Array.isArray(roster.players) ? roster.players : [];
        var starterKey = ownStarter && ownStarter.name ? normalizeName(ownStarter.name) : '';
        var arms = players.filter(function (p) {
            return p && p.mlbId && /^(P|SP|RP|CP)$|Relief|Pitcher/i.test(String(p.position || '')) && normalizeName(p.name) !== starterKey;
        }).map(function (p) {
            var s = cachedPlayerStat(p.mlbId, 'pitching');
            if (!s) return null;
            var ip = ipStringToDecimal(s.inningsPitched);
            var gs = Number(s.gamesStarted || 0), g = Number(s.gamesPlayed || 0);
            var era = Number(s.era);
            if (!Number.isFinite(ip) || ip < 10) return null;
            if (gs >= 4 || (g > 0 && gs / g >= 0.5)) return null; // exclude starters
            if (!Number.isFinite(era) || era <= 0 || era >= 30) return null;
            return { name: p.name, mlbId: p.mlbId, era: era, saves: Number(s.saves || 0), holds: Number(s.holds || 0), ip: ip, hand: pitchHandOf(p.mlbId) };
        }).filter(Boolean);
        if (arms.length < 2) return null;
        // Closer = saves leader (ERA tiebreak); setup + bridge = best ERAs remaining.
        var closer = arms.slice().sort(function (a, b) { return (b.saves - a.saves) || (a.era - b.era); })[0];
        var rest = arms.filter(function (a) { return a !== closer; }).sort(function (a, b) { return a.era - b.era; });
        var setup = rest[0];
        // SETUP_BY_HOLDS_20261031: the best raw ERA left after the closer is mostly
        // the smallest sample. On the 10/31 rosters it named the setup man of 23 of
        // 30 clubs as someone other than the club's holds leader, e.g. HOU a 15 IP
        // arm with 0 holds over a 12-hold reliever, KC a 14 IP arm with 2 holds.
        // Holds are the record of who a manager actually trusts with a late lead,
        // so the holds leader (5+ holds) takes the setup role; ERA breaks ties and
        // is still the fallback when nobody has 5.
        if (workloadV2()) {
            var holdsLeader = rest.slice().sort(function (a, b) { return (b.holds - a.holds) || (a.era - b.era); })[0];
            if (holdsLeader && holdsLeader.holds >= 5) setup = holdsLeader;
        }
        var bridge = rest[1] || null; // third real arm (best ERA after setup); null if only 2 qualify
        // Ordered low -> high leverage so evActivePitcher walks bridge -> setup -> closer.
        // (A 4th "long" arm was tested June 28 but overshot pitchers/team to 4.4 and,
        // by keeping late innings too fresh, pushed extra-inning games to ~15%; reverted.)
        var ordered = [];
        if (workloadV2()) {
            // REAL_BULLPEN_DEPTH_20260827 -- a real staff is deeper than three arms.
            //
            // Measured on 4,860 real team-games of 2025, a club uses 4.29 pitchers
            // a game: 4 in 32.7% of them, 5 in 26.1%, six or more in 15.3%. This
            // engine could field a starter and three relievers, so 41% of the real
            // distribution was structurally unreachable and the last arm absorbed
            // everything the schedule had nowhere else to put -- the third reliever
            // onward worked 5.36 outs against a real 3.02.
            //
            // A fourth arm was tried in June 2026 and reverted for overshooting
            // pitchers-per-team-game to 4.4 and pushing extra-inning games toward
            // 15%. That test predates two things that change the arithmetic: arms
            // now leave mid-inning rather than each consuming a whole one, and the
            // starter now comes out on a pitch count. 4.4 was also not far wrong --
            // reality is 4.29, and the three-arm staff cannot reach it from below.
            //
            // Up to five arms, ordered low to high leverage. evActivePitcher's
            // scheduler already splits the span between the starter's exit and the
            // ninth across however many middle arms exist, so nothing else changes.
            // POSTSEASON_MODE_20261001: a playoff pen is shorter and top heavy.
            // Managers stop using the back of the bullpen in close October games,
            // so the postseason staff keeps the three best middle arms instead of
            // four. Modeling assumption, not a measured figure. Regular season
            // (postseason falsy) is byte identical to before.
            // POSTSEASON_PEN_DEPTH_20261023: reversed. On every postseason game
            // of 2022-2025 a club used 5.03 pitchers against 4.26 in the 2025
            // regular season: October pens are top heavy in WHO pitches the
            // late innings (the leverage rule in evActivePitcher), but managers
            // use MORE arms, each for less. Three middle arms left the ladder
            // so short that the closer was the next rung by the 7th and a
            // position player pitched in 11.5% of simulated World Series
            // team-games (8.3% in games decided by four or fewer).
            // SETUP_BY_HOLDS_20261031: same depth whoever the setup man is (rest[0]
            // was always inside the slice before, so this is identical when he is).
            var middle = rest.filter(function (a) { return a !== setup; }), room = (postseason ? 5 : 4) - 1;
            // MLB_PEN_REST_20261226: with a workload ledger the middle arms are the rested ones
            // first, then by ERA. On 2022-26 real games this names the relievers who really
            // pitched more often than ERA alone in every season. A tired closer or setup man is replaced by one
            // more middle arm. Regular season only; without a ledger the order is unchanged.
            var pen = !postseason && team && state.liveContext && state.liveContext.bullpenWorkload && state.liveContext.bullpenWorkload[team.abbreviation];
            if (pen && pen.count) {
                var tier = function (a) { return evRestTier(bullpenWorkloadOf(team, a.mlbId)); };
                middle.sort(function (a, b) { return (tier(a) - tier(b)) || (a.era - b.era); });
                room += (tier(setup) === 2 ? 1 : 0) + (tier(closer) === 2 ? 1 : 0);
                middle = middle.slice(0, room).sort(function (a, b) { return a.era - b.era; });
            }
            var depth = middle.slice(0, room).reverse(); // worst ERA first, best last
            for (var di = 0; di < depth.length; di++) {
                if (depth[di] !== setup) ordered.push(depth[di]);
            }
            ordered.push(setup);
            ordered.push(closer);
        } else {
            if (bridge) ordered.push(bridge);
            ordered.push(setup);
            ordered.push(closer);
        }
        // The qualified relievers left out of the ladder: the depth arm draws
        // from these before it falls back to a generic one.
        var reserve = rest.filter(function (a) { return ordered.indexOf(a) === -1; });
        // Then the roster relievers with too few innings to qualify for the
        // ladder (fewer than 10 IP): still real arms, behind everyone else.
        if (workloadV2()) {
            players.forEach(function (p) {
                if (!p || !p.mlbId || !/^(P|SP|RP|CP)$|Relief|Pitcher/i.test(String(p.position || '')) || normalizeName(p.name) === starterKey) return;
                if (arms.some(function (a) { return a.mlbId === p.mlbId; })) return;
                var s = cachedPlayerStat(p.mlbId, 'pitching');
                if (!s) return;
                var ip = ipStringToDecimal(s.inningsPitched), gs = Number(s.gamesStarted || 0), g = Number(s.gamesPlayed || 0);
                if (!Number.isFinite(ip) || ip < 1 || ip >= 10 || gs >= 4 || (g > 0 && gs / g >= 0.5)) return;
                reserve.push({ name: p.name, mlbId: p.mlbId, era: Number(s.era), hand: pitchHandOf(p.mlbId) });
            });
        }
        // Rotation starters other than tonight's: in October they are the long
        // relievers of last resort (a deep extra-inning game), never the plan.
        // MARATHON_DEPTH_20261023: the regular season too. A real club has 13
        // pitchers, and in a 15th-inning tie the manager uses a starter who is
        // not scheduled soon before he sends out a shortstop. They sit at the
        // very end of the reserve list, so they are reached only after every
        // reliever, and evDepthArm skips any the ledger shows pitched recently.
        var reserveStarters = [];
        if (workloadV2()) {
            reserveStarters = players.filter(function (p) {
                return p && p.mlbId && /^(P|SP|RP|CP)$|Relief|Pitcher/i.test(String(p.position || '')) && normalizeName(p.name) !== starterKey;
            }).map(function (p) {
                var s = cachedPlayerStat(p.mlbId, 'pitching');
                if (!s) return null;
                var ip = ipStringToDecimal(s.inningsPitched), gs = Number(s.gamesStarted || 0), g = Number(s.gamesPlayed || 0), era = Number(s.era);
                if (!Number.isFinite(ip) || ip < 20 || !(gs >= 4 || (g > 0 && gs / g >= 0.5))) return null;
                if (!Number.isFinite(era) || era <= 0 || era >= 30) return null;
                return { name: p.name, mlbId: p.mlbId, era: era, hand: pitchHandOf(p.mlbId), long: true };
            }).filter(Boolean).sort(function (a, b) { return a.era - b.era; });
        }
        return { setup: setup, closer: closer, bridge: bridge, ordered: ordered, reserve: reserve.concat(reserveStarters) };
    }
    var RELIEF_SECOND_INNING_P = 0.22;
    var RELIEF_OUTS_PER_APP = 3.5, STARTER_RELIEF_PRIOR_K = 1.6, BULK_POCKET_OUTS = 9;
    // starter length: pitch leash and the efficient starter rule follow his projected length
    var NR_LEN = { k: 0, b: 0, g: 4, l: 3.5, lo: 0 };
    function nrLen(side) { var R = nrOf(), p = side.pitchers && side.pitchers[0]; return (R && R.len && p && R.len[p.mlbId]) || null; }
    function evStarterOuts(starter, team) {
        if (nrOf() && nrOf().lenk) NR_LEN = nrOf().lenk;
        var nl = nrOf() && nrOf().len && starter && nrOf().len[starter.mlbId]; if (nl) return { outs: nl + (nl < 10 ? -0.8 : (nl - 15.8) * NR_LEN.k + NR_LEN.b), isOpener: nl < 10 };
        var quality = Number(starter && starter.quality); if (!Number.isFinite(quality)) quality = 100;
        var era = Number(starter && starter.era);
        var stat = starter && starter.mlbId ? cachedPlayerStat(starter.mlbId, 'pitching') : null;
        if (stat) {
            var starterOutsTotal = ipStringToOuts(stat.inningsPitched); var gs = Number(stat.gamesStarted || 0);
            // STARTER_LEN_FROM_STARTS_20261101: the season line mixes starts and
            // relief. ip/gs charged every relief inning to his starts, so a reliever
            // making a spot start or opening (2 GS in 31 games, 48 IP) read as a
            // 24-out starter and was regressed only toward 16. Measured on 1,400 real
            // 2025 starts (statsapi season line as of the game date, real boxscore
            // length): probable starters with no start yet went 7.2 outs (engine plan
            // 15.6), those with fewer than half their games started 10.6 (plan 20.0),
            // regular starters 15.9 (16.3). Relief appearances are now charged at the
            // real relief average (3.5 outs, capped at his own outs per game) before
            // dividing by starts, and a relief-first pitcher's prior is his relief
            // length (1.6 x outs per appearance: 5.1 outs real for a 3-out reliever,
            // 12.2 for a 6+ out long man) instead of a full start. Under the flag only.
            if (workloadV2() && starterOutsTotal > 0) {
                var gp = Number(stat.gamesPitched || stat.gamesPlayed || 0);
                if (gp >= gs && gp > 0) {
                    var reliefApps = gp - gs;
                    var openerLen = clamp(STARTER_RELIEF_PRIOR_K * starterOutsTotal / gp, 3, 15);
                    var lenOut;
                    if (gs === 0) lenOut = Math.round(openerLen);
                    else {
                        var perStart = Math.max(3, (starterOutsTotal - reliefApps * Math.min(RELIEF_OUTS_PER_APP, starterOutsTotal / gp)) / gs);
                        if (gs >= 8 && perStart < 9) lenOut = clamp(Math.round(perStart), 3, 9);
                        else {
                            var wS = clamp(gs / 12, 0, 1);
                            lenOut = clamp(Math.round(perStart * wS + (gs / gp >= 0.5 ? 16 : openerLen) * (1 - wS)), 3, 21);
                        }
                    }
                    // Under three innings he is an opener: the next arm is the bulk man.
                    return { outs: lenOut, isOpener: lenOut < 9 };
                }
            }
            if (starterOutsTotal > 0 && gs > 0) {
                var perStartOuts = starterOutsTotal / gs;
                // OPENER_DETECTION_20260727: a real opener's per-start average is
                // nothing like a short-outing regular starter - nobody averages
                // under 3 IP/start across 8+ real starts without being used as an
                // opener specifically (an actual bad starter still averages 4+ IP
                // before getting pulled from the rotation). Detected from the SAME
                // real ip/gs data already fetched for every starter - not a
                // fabricated toggle. Bypasses the normal regression (which floors
                // at 12 outs / 4 IP and would otherwise force even a true opener
                // up to a full start-length outing) and returns his own real short
                // length directly, flagged so evBuildSide can model the next arm
                // as a BULK reliever instead of a normal 3-IP bridge man.
                if (gs >= 8 && perStartOuts < 9) {
                    return { outs: clamp(Math.round(perStartOuts), 3, 9), isOpener: true };
                }
                // STARTER_LEN_REGRESS_20260628 (retuned 20260725): outs-per-start from
                // raw ip/gs is unstable for small samples (a swingman with 3 starts +
                // long relief reads as a 7-IP "starter"). Regress toward the league
                // per-start mean with weight by games started, and cap at 21 outs (7 IP)
                // so no simulated starter routinely throws a complete game. Established
                // starters (12+ GS) keep their real workload. FIX 20260725: the regress
                // target was 17 outs, mislabeled "5.2 IP" in the original comment - 17
                // outs is actually 5.67 DECIMAL innings (baseball box-score notation
                // "5.2" means 5-and-two-thirds, i.e. 17 outs, which is NOT the same as
                // the sabermetric decimal average). The real modern-MLB DECIMAL average
                // is ~5.2-5.3 IP/start (16 outs) - audit measured the engine averaging
                // 6.1 decimal IP against that target before this fix. Retargeted to 16.
                var w = clamp(gs / 12, 0, 1);
                // WORKLOAD_V2_20260827: the floor. Measured against 400 real games,
                // the tenth percentile of a real starter's outing is 9 outs -- three
                // innings -- and the engine's tenth percentile was 12, which is
                // exactly where this clamp sat. The floor was not a safety net, it
                // was the entire left tail: no simulated starter could have the kind
                // of night that ends in the third, and the mean rose 1.8 outs because
                // of it. Dropping the floor to 9 restores the tail the data has.
                return {
                    outs: clamp(Math.round(perStartOuts * w + 16 * (1 - w)), workloadV2() ? 9 : 12, 21),
                    isOpener: false,
                };
            }
        }
        // No-data fallback (synthetic teams, uncached pitchers): same 20260725 fix -
        // base shifted from 18 (6.0 decimal IP) to 15.6 (5.2 decimal IP, the real
        // modern-MLB average), clamp shifted down to match.
        var outs = 15.6 + (quality - 100) * 0.10;
        if (Number.isFinite(era)) outs += (4.2 - era) * 0.9;
        return { outs: clamp(Math.round(outs), 9, 20), isOpener: false };
    }
    // Simulate one half inning for `bat` side against the active pitcher object.
    // endLead (optional): walk-off rule — the half ends as soon as runs exceed this
    // deficit (checked at the end of each PA, so a walk-off HR counts every run).
    // EXTRA_INNINGS_RULE_REMOVAL_20260727: extra innings start bases-empty, same
    // as any other half-inning - real MLB discontinued the automatic placed-
    // runner-on-2nd rule after the 2022 season, and this engine no longer models
    // it (see the extra-innings loop in evSimGame for the removal).
    // =====================================================================
    // TMR_EVENTLOG_20260723 (Stage 2) — the authoritative structured event log.
    //
    // Every displayed number (line score, batting table, pitching table,
    // play-by-play, game notes) is a FOLD over this one array. Nothing is
    // counted twice and nothing is invented at render time. The log is built
    // only for the displayed game; the 2000-game win-probability sample runs
    // with logging off so its cost is unchanged.
    //
    // The log does NOT drive the simulation - it records it. The one place it
    // changes engine behaviour is the pitch sequence: PC/ST used to be sampled
    // from a formula that could not produce a legal ball/strike progression
    // (a 4-pitch walk with 2 strikes). They are now a byproduct of a real
    // pitch-by-pitch sequence, so pitch counts reconcile with the pitch log.
    // That shifts the RNG stream, so the calibration gate is re-run.
    // =====================================================================
    var EL_TYPES = {
        PA: 'PA', STEAL: 'STEAL', PICKOFF: 'PICKOFF', SUB: 'SUB', INJURY: 'INJURY',
        EJECTION: 'EJECTION', INNING_START: 'INNING_START', INNING_END: 'INNING_END', GAME_END: 'GAME_END',
        WILD_PITCH: 'WILD_PITCH', PASSED_BALL: 'PASSED_BALL', BALK: 'BALK', INTERFERENCE: 'INTERFERENCE',
        PLACED_RUNNER: 'PLACED_RUNNER'
    };
    function elNewLog(gameId) {
        return { gameId: gameId || 'sim', seq: 0, events: [], scoring: [] };
    }
    function elPush(log, e) {
        if (!log) return null;
        e.gameId = log.gameId;
        e.seq = ++log.seq;
        log.events.push(e);
        return e;
    }
    // Deterministic auxiliary PRNG. Batted-ball detail (exit velocity, launch
    // angle, direction, distance) is cosmetic colour on an outcome the engine
    // has already decided, so it is drawn from a seeded stream keyed to the
    // event - never from the simulation's own random(), which would perturb
    // the calibrated model.
    function elRng(seed) {
        var s = (seed >>> 0) || 0x9e3779b9;
        return function () {
            s ^= s << 13; s >>>= 0;
            s ^= s >>> 17;
            s ^= s << 5; s >>>= 0;
            return s / 4294967296;
        };
    }
    function elHashSeed() {
        var h = 2166136261;
        for (var i = 0; i < arguments.length; i++) {
            var str = String(arguments[i]);
            for (var j = 0; j < str.length; j++) {
                h ^= str.charCodeAt(j);
                h = (h * 16777619) >>> 0;
            }
            h = (h ^ 0x9e3779b9) >>> 0;
        }
        return h >>> 0;
    }
    var EL_FIELD_NAMES = {
        LF: 'left field', LCF: 'left-center field', CF: 'center field', RCF: 'right-center field', RF: 'right field',
        '1B': 'first', '2B': 'second', '3B': 'third', SS: 'shortstop', P: 'the pitcher', C: 'the catcher'
    };
    var EL_BIP_NAMES = { GB: 'ground ball', LD: 'line drive', FB: 'fly ball', PU: 'pop up' };
    // Every play-by-play sentence is generated from the structured event, never
    // written by hand: outcome code + batted-ball detail + the run ledger.
    function elDescribePa(code, batter, pitcherName, bip, runsScored, outsAfter, ofAssist, isWalkOff, advErr, airDp, force, typed) {
        var where = bip ? (EL_FIELD_NAMES[bip.field] || bip.field) : null;
        var shape = bip ? EL_BIP_NAMES[bip.type] : null;
        var s;
        if (code === 'BB') s = batter + ' walks';
        else if (code === 'HBP') s = batter + ' is hit by a pitch';
        else if (code === 'K') s = batter + ' strikes out';
        else if (code === 'HR') s = batter + ' homers on a ' + shape + ' to ' + where + (bip && bip.dist ? ' (' + bip.dist + ' ft)' : '');
        else if (code === '3B') s = batter + ' triples on a ' + shape + ' to ' + where;
        else if (code === '2B') s = batter + ' doubles on a ' + shape + ' to ' + where;
        else if (code === '1B') s = batter + ' singles on a ' + shape + ' to ' + where;
        else if (code === 'E') s = batter + ' reaches on an error on a ' + shape + ' to ' + where;
        else if (code === 'SF') s = batter + ' hits a sacrifice fly to ' + where;
        else if (code === 'SH') s = batter + ' sacrifice bunts';
        else if (force) s = batter + ' grounds into a force out, ball hit to ' + where;
        else if (code === 'GIDP' && typed && bip && bip.field === '2B') s = batter + ' grounds into a double play, second to shortstop to first';
        else if (code === 'GIDP') s = batter + ' grounds into a double play, ' + where + ' to second to first';
        else s = batter + (bip && bip.type === 'GB' ? ' grounds out to ' + where : bip && bip.type === 'PU' ? ' pops out to ' + where : bip && bip.type === 'LD' ? ' lines out to ' + where : ' flies out to ' + where);
        var scorers = (runsScored || []).filter(function (r) { return r.runnerId; }).map(function (r) { return r.runnerId; });
        if (code === 'HR') scorers = scorers.filter(function (n) { return n !== batter; });
        if (scorers.length === 1) s += '. ' + scorers[0] + ' scores';
        else if (scorers.length > 1) s += '. ' + scorers.slice(0, -1).join(', ') + ' and ' + scorers[scorers.length - 1] + ' score';
        // OOB_NARRATION_20261031: say where the out was made. Every out on the
        // bases read "thrown out at home", including a runner cut down at third
        // and a batter caught stretching a single.
        if (force) s += '. Runner out at ' + force;
        if (airDp) s += '. Runner doubled off ' + airDp;
        if (advErr) s += '. Runners advance on an error';
        if (ofAssist === 'third') s += '. Runner thrown out at third';
        else if (ofAssist === 'second') s += '. ' + batter + ' thrown out trying for second';
        else if (ofAssist) s += '. Runner thrown out at home';
        // WALKOFF_NARRATION_20260726: the game just ended on this play - say so
        // instead of an outs count that no longer means anything (the half-inning
        // stops immediately, whatever the out total happened to be).
        s += isWalkOff ? (code === 'HR' ? '. Walk-off home run! Game over' : '. Walk-off! Game over') :
            '. ' + (outsAfter >= 3 ? '3 outs' : outsAfter === 1 ? '1 out' : outsAfter + ' outs');
        return s;
    }
    var EL_FIELDS_GB = ['3B', 'SS', '2B', '1B', 'P'];
    var EL_FIELDS_AIR = ['LF', 'LCF', 'CF', 'RCF', 'RF'];
    // Batted-ball profile per outcome, anchored on real Statcast distributions.
    // kind: what the engine already decided about an out or error. GB = on the ground,
    // FB = a fly ball deep enough to move a runner, AIR = any ball in the air. Without it the type is drawn.
    function elBattedBall(code, seed, kind) {
        var r = elRng(seed);
        var type, ev, la, field, dist = null;
        if (code === 'hr') {
            type = r() < 0.14 ? 'LD' : 'FB';
            ev = 98 + r() * 14;
            la = 20 + r() * 15;
            dist = Math.round(365 + (ev - 98) * 7 + (r() - 0.5) * 40);
            field = EL_FIELDS_AIR[Math.floor(r() * 5)];
        } else if (code === 'b3') {
            type = r() < 0.55 ? 'LD' : 'FB';
            ev = 95 + r() * 12; la = 8 + r() * 18;
            field = r() < 0.55 ? 'RCF' : (r() < 0.5 ? 'LCF' : 'CF');
        } else if (code === 'b2') {
            type = r() < 0.62 ? 'LD' : (r() < 0.5 ? 'FB' : 'GB');
            ev = 94 + r() * 13; la = type === 'GB' ? -2 + r() * 8 : 10 + r() * 16;
            field = type === 'GB' ? (r() < 0.5 ? 'LF' : 'RF') : EL_FIELDS_AIR[Math.floor(r() * 5)];
        } else if (code === 'b1') {
            type = r() < 0.44 ? 'LD' : (r() < 0.72 ? 'GB' : 'FB');
            ev = 80 + r() * 20; la = type === 'GB' ? -8 + r() * 12 : (type === 'LD' ? 8 + r() * 12 : 24 + r() * 12);
            field = type === 'GB' ? EL_FIELDS_GB[Math.floor(r() * 5)] : EL_FIELDS_AIR[Math.floor(r() * 5)];
        } else { // batted-ball out / error / sac
            type = r() < 0.45 ? 'GB' : 'AIR';
            if (kind) type = kind;
            if (type === 'AIR') type = (r() < 0.72 ? 'FB' : (r() < 0.9 ? 'LD' : 'PU'));
            ev = 70 + r() * 25;
            la = type === 'GB' ? -18 + r() * 16 : (type === 'LD' ? 8 + r() * 12 : (type === 'PU' ? 55 + r() * 20 : 26 + r() * 18));
            field = type === 'GB' ? EL_FIELDS_GB[Math.floor(r() * 5)] : EL_FIELDS_AIR[Math.floor(r() * 5)];
        }
        return {
            type: type, field: field,
            ev: Math.round(ev * 10) / 10,
            la: Math.round(la),
            dist: dist
        };
    }
    // Real pitch-by-pitch sequence for one plate appearance. Walks end on ball
    // four, strikeouts end on the third strike, balls in play end on a swing,
    // fouls with two strikes extend the at-bat - so the count is always legal
    // and PC/ST are simply the length and the strike tally of this array.
    // PITCH_ECONOMY_RECAL_20261030: with the strikeout recalibration (more
    // two-strike counts) the 0.545 / 0.38 foul rates overshot: 3.97 pitches per
    // plate appearance against a real 3.84 on the same 700 real 2025-26 games
    // (same counting rule both sides), so starters spent 5.68 pitches per out
    // against a real 5.51 and ran out of pitches an inning early. 0.527 / 0.37
    // measured 3.85 and 5.51.
    var BIP_FOUL = 0.527, BIP_TWO_STRIKE_FOUL = 0.37;
    // PITCH_COUNT_SHAPE_20261031 (workloadV2 only; the flag-off path is unchanged).
    // The sequence generator below matched the MEAN pitches per plate appearance
    // but not the shape: on 700 real 2025-26 games' worth of simulated PAs it gave
    // 31% one-pitch balls in play (real 17%), 8% balls in play after 9+ pitches
    // (real 0.5%), strikeouts on three pitches 30% of the time (real 17%) and
    // walks of 9+ pitches 16% (real 2%). That spread is what put one-inning relief
    // outings at 30+ pitches twice as often as real (5.1% vs 2.7%). The length of
    // each plate appearance is now drawn from the measured distribution for its
    // outcome (statsapi pitch-by-pitch, 17,508 PAs from 230 games of 2025), and a
    // legal count is built to that length. Outcome rates are untouched: only how
    // many pitches each PA takes.
    var EV_PA_LEN = {
        bip: [0.1714, 0.2166, 0.1943, 0.1668, 0.1187, 0.081, 0.0318, 0.0127, 0.0034, 0.0021, 0.0007, 0.0006],
        so: [0, 0, 0.1656, 0.267, 0.2576, 0.1882, 0.078, 0.0264, 0.0119, 0.0041, 0.0005, 0.0008],
        bb: [0, 0, 0, 0.1627, 0.2856, 0.2938, 0.1444, 0.0719, 0.0202, 0.0113, 0.0013, 0.0025],
        hbp: [0.2203, 0.2034, 0.2203, 0.1186, 0.1356, 0.0734, 0.0169, 0.0113, 0, 0, 0, 0]
    };
    function evDrawPaLength(table, random) {
        var tot = 0, i;
        for (i = 0; i < table.length; i++) tot += table[i];
        var r = random() * tot;
        for (i = 0; i < table.length; i++) { r -= table[i]; if (r < 0) return i + 1; }
        return table.length;
    }
    function evPitchSequenceShaped(code, isHbp, random) {
        var kind = isHbp ? 'hbp' : (code === 'bb' ? 'bb' : (code === 'so' ? 'so' : 'bip'));
        var len = evDrawPaLength(EV_PA_LEN[kind], random);
        var pre = len - 1;
        // How many of the non-final pitches are balls. A walk needs exactly
        // three before ball four; a strikeout needs room for two strikes
        // before strike three; nobody gets past three balls otherwise.
        var balls;
        if (kind === 'bb') balls = 3;
        else {
            var cap = Math.min(3, kind === 'so' ? Math.max(0, pre - 2) : pre);
            balls = 0;
            for (var k = 0; k < pre && balls < cap; k++) if (random() < 0.42) balls++;
        }
        var calls = [], j;
        for (j = 0; j < balls; j++) calls.push('B');
        for (j = balls; j < pre; j++) calls.push('S');
        for (j = calls.length - 1; j > 0; j--) { var x = Math.floor(random() * (j + 1)), t = calls[j]; calls[j] = calls[x]; calls[x] = t; }
        // A strikeout's last strike must come at two strikes, so the two
        // count strikes are guaranteed by moving strike-type pitches ahead of
        // any trailing balls only when needed (the count stays legal).
        var seq = [], b = 0, s = 0;
        function add(call) {
            seq.push({ n: seq.length + 1, call: call, b: b, s: s });
            if (call === 'B') b++;
            else if (call === 'F') { if (s < 2) s++; }
            else if (call === 'CS' || call === 'SS') s++;
        }
        for (j = 0; j < calls.length; j++) {
            if (calls[j] === 'B') { add('B'); continue; }
            if (s >= 2) { add('F'); continue; }
            var u = random();
            add(u < 0.40 ? 'F' : (u < 0.72 ? 'CS' : 'SS'));
        }
        if (kind === 'bb') add('B');
        else if (kind === 'hbp') add('H');
        else if (kind === 'so') {
            while (s < 2) add(random() < 0.5 ? 'CS' : 'SS'); // only if the draw left too few strikes
            add(random() < 0.52 ? 'SS' : 'CS');
        } else add('X');
        var strikes = 0;
        for (var i2 = 0; i2 < seq.length; i2++) {
            var c2 = seq[i2].call;
            if (c2 === 'CS' || c2 === 'SS' || c2 === 'F' || c2 === 'X') strikes++;
        }
        return { pitches: seq, count: seq.length, strikes: strikes };
    }
    function evPitchSequence(code, isHbp, random) {
        if (workloadV2()) return evPitchSequenceShaped(code, isHbp, random);
        var seq = [], b = 0, s = 0, MAX = 14;
        function add(call) {
            seq.push({ n: seq.length + 1, call: call, b: b, s: s });
            if (call === 'B') b++;
            else if (call === 'F') { if (s < 2) s++; }
            else if (call === 'CS' || call === 'SS') s++;
        }
        // `rush` forces the at-bat toward its terminal pitch once the sequence has
        // run long, so every PA ends on a legal count (ball four, strike three, or
        // a ball in play) instead of being truncated by the loop guard.
        while (true) {
            var rush = seq.length >= MAX;
            var call;
            if (isHbp) {
                // Hit by pitch: an ordinary count, then the pitch that gets him.
                if (rush || b === 3 || (seq.length >= 1 && random() < 0.42)) { add('H'); break; }
                call = random() < 0.52 ? 'B' : 'F';
                add(call);
            } else if (code === 'bb') {
                if (b === 3) { add('B'); break; }          // ball four ends it
                if (rush) { add('B'); continue; }
                if (s === 2) call = random() < 0.42 ? 'B' : 'F';
                else call = random() < 0.68 ? 'B' : (random() < 0.50 ? 'CS' : 'F');
                add(call);
            } else if (code === 'so') {
                if (s === 2) {
                    // Two strikes: foul it off, or the at-bat ends on strike three.
                    if (!rush && random() < 0.30) { add('F'); continue; }
                    add(random() < 0.52 ? 'SS' : 'CS');
                    break;
                }
                if (b === 3 || rush) call = random() < 0.40 ? 'CS' : (random() < 0.5 ? 'SS' : 'F');
                else call = random() < 0.35 ? 'B' : (random() < 0.34 ? 'CS' : (random() < 0.46 ? 'SS' : 'F'));
                add(call);
            } else {
                // Ball in play. Target mix per pitch: 34% ball, 33% foul, 33% contact.
                // PITCH_ECONOMY_20261023: measured on real-data sims the engine threw
                // 3.66 pitches per plate appearance against MLB's ~3.9, so a starter
                // reached a given out count about 25 pitches early and box scores
                // showed hooks at 60-70 pitches. Balls in play now see a few more
                // fouls first. Pitch counts only: the PA outcome is drawn elsewhere.
                if (rush) { add('X'); break; }
                if (s === 2 && random() < (workloadV2() ? BIP_TWO_STRIKE_FOUL : 0.34)) { add('F'); continue; }
                if (b < 3 && random() < 0.34) { add('B'); continue; }
                if (random() < (workloadV2() ? BIP_FOUL : 0.50)) { add('F'); continue; }
                add('X');
                break;
            }
        }
        var strikes = 0;
        for (var i = 0; i < seq.length; i++) {
            var c = seq[i].call;
            if (c === 'CS' || c === 'SS' || c === 'F' || c === 'X') strikes++;
        }
        return { pitches: seq, count: seq.length, strikes: strikes };
    }
    // =====================================================================
    // TMR_ROSTER_STATE_20260723 (Stage 3) — legal in-game roster state:
    // substitutions, injuries, ejections.
    //
    // This entire subsystem runs ONLY in the displayed (event-logged) game. The
    // 2000-game win-probability sample and the offline calibration gate call
    // evSimGame WITHOUT a log sink, so none of this fires there and the model
    // stays byte-identical (verified by the calibration gate being unchanged).
    //
    // Substitution mechanism: base runners are stored as batting-order SLOT
    // indices and lineup[slot] holds the current occupant, so a substitution is a
    // single occupant swap — a pinch hitter swaps before batting, a pinch runner
    // swaps while the slot is on base (inheriting the base), a defensive/injury/
    // ejection replacement swaps and the outgoing player is marked removed and can
    // never re-enter. Every slot keeps the full history of who occupied it
    // (lineupSlots[slot]) so the box score shows starter + subs indented.
    // =====================================================================
    var EL_INJURY = {
        // Per-event probabilities, tuned so total injuries land ≈0.25/game (≤0.35
        // cap, calibrated against real MLB in-game injury frequency). A test hook
        // scales all of these via window.__EL_INJURY_MULT for the legality fuzzer.
        perPa: 0.00080,     // swing / general
        perHbp: 0.026,      // hit by pitch — the classic in-game injury
        perSteal: 0.0060,   // sliding into a base
        perPitcherAppearance: 0.0040, // pitching motion, per arm per game
        perBip: 0.00075     // fielding / running out a batted ball
    };
    var EL_EJECT = {
        // Ejections are rarer than injuries (real MLB ≈0.05/game across everyone).
        perCloseCallPa: 0.00055,  // arguing a call, elevated in tight games
        perHbp: 0.0050,           // benches-warned / retaliation reads
        managerShare: 0.62        // share of ejections that are the manager, not a player
    };
    // Body areas drawn from a pool appropriate to how the injury happened, so an HBP
    // hurts a hand/wrist and a pitching-motion injury is an arm/shoulder — not random.
    var EL_BODY_AREAS = {
        pitch: ['left shoulder', 'right shoulder', 'left elbow', 'right elbow', 'right forearm', 'left forearm', 'lat', 'right oblique'],
        hbp: ['left hand', 'right hand', 'left wrist', 'right wrist', 'left forearm', 'right elbow', 'left foot', 'right knee'],
        run: ['left hamstring', 'right hamstring', 'left quad', 'right quad', 'left ankle', 'right ankle', 'left knee', 'right knee'],
        swing: ['left oblique', 'right oblique', 'lower back', 'left wrist', 'right wrist', 'left hand', 'right hand'],
        field: ['left ankle', 'right ankle', 'left knee', 'right knee', 'left shoulder', 'right shoulder', 'left wrist', 'lower back']
    };
    function elBodyArea(mechanism, r) {
        var pool = /hit by pitch/.test(mechanism) ? EL_BODY_AREAS.hbp
            : /pitching/.test(mechanism) ? EL_BODY_AREAS.pitch
            : /baserunning|slide|collision/.test(mechanism) ? EL_BODY_AREAS.run
            : /swing/.test(mechanism) ? EL_BODY_AREAS.swing
            : EL_BODY_AREAS.field;
        return pool[Math.floor(r() * pool.length)];
    }
    var EL_EJECT_CAUSES = ['arguing a called third strike', 'arguing a ball/strike call',
        'arguing a safe/out call at a base', 'arguing a checked-swing call',
        'arguing after a hit-by-pitch', 'continued arguing after a warning'];
    function elInjurySeverity(r) {
        // Weighted toward minor. Returns { severity, outcome, remains, missedGames, penalty }.
        var x = r();
        if (x < 0.55) return { severity: 'minor', outcome: 'evaluated and remained in the game', remains: true, missedGames: 0, penalty: 0 };
        if (x < 0.78) return { severity: 'minor', outcome: 'remained in the game with reduced effectiveness', remains: true, missedGames: 0, penalty: 0.35 };
        if (x < 0.93) return { severity: 'moderate', outcome: 'removed from the game as a precaution', remains: false, missedGames: 0, penalty: 0 };
        if (x < 0.985) return { severity: 'moderate', outcome: 'unable to continue; listed day-to-day', remains: false, missedGames: 3, penalty: 0 };
        return { severity: 'significant', outcome: 'unable to continue; expected multi-game absence', remains: false, missedGames: 15, penalty: 0 };
    }
    // Build the bench: verified non-pitchers beyond the nine starters, as full
    // batter objects ready to be swapped into a lineup slot. Empty for synthetic
    // teams (no roster) — which is exactly why the offline gate never substitutes.
    function evBuildBench(team, roster, parkHr) {
        var players = Array.isArray(roster && roster.players) ? roster.players : [];
        var pitcherRe = /^(P|SP|RP|CP|Relief|Pitcher)$/i;
        var nonPitchers = players.filter(function (p) { return p && !pitcherRe.test(String(p.position || '')); });
        var benchPlayers = nonPitchers.slice(9); // beyond the 9 starters
        return benchPlayers.map(function (p) {
            var seasonStat = p.mlbId ? cachedPlayerStat(p.mlbId, 'hitting') : null;
            var pa = seasonStat ? Number(seasonStat.plateAppearances || 0) : 0;
            var rw = batterTrust(pa);
            var LG = { ops: 0.715, avg: 0.245, slg: 0.400, kRate: 0.225, bbRate: 0.085, hrRate: 0.033 };
            function reg(obs, lg) { return (obs == null || !Number.isFinite(obs)) ? lg : obs * rw + lg * (1 - rw); }
            var hasReal = !!(seasonStat && Number.isFinite(Number(seasonStat.ops)) && pa >= 15);
            var statObj = hasReal ? {
                real: true, ops: reg(Number(seasonStat.ops), LG.ops), avg: reg(Number(seasonStat.avg), LG.avg),
                slg: reg(Number(seasonStat.slg), LG.slg),
                kRate: reg(Number(seasonStat.strikeOuts || 0) / Math.max(1, pa), LG.kRate),
                bbRate: reg(Number(seasonStat.baseOnBalls || 0) / Math.max(1, pa), LG.bbRate),
                hrRate: reg(Number(seasonStat.homeRuns || 0) / Math.max(1, Number(seasonStat.atBats || 1)), LG.hrRate),
                ab: Number(seasonStat.atBats || 0), pa: pa
            } : null;
            var baseVec = nrBat(p.mlbId, null) || (statObj ? evBatterVector(statObj) : evSyntheticVector(team && team.offense, 7));
            var pos = playerPositionLabel(p) || 'PH';
            return {
                pid: p.mlbId ? ('id' + p.mlbId) : ('nm' + normalizeName(p.name)),
                baseVec: baseVec, baseVecVsL: nrBat(p.mlbId, 'L') || baseVec, baseVecVsR: nrBat(p.mlbId, 'R') || baseVec,
                playerName: p.name, name: p.name + ' (' + pos + ')', rawPos: pos,
                realAvg: hasReal ? Number(seasonStat.avg) : null,
                realOps: hasReal ? Number(seasonStat.ops) : null,
                realSlg: hasReal && seasonStat.slg != null ? Number(seasonStat.slg) : null,
                realObp: hasReal
                    ? (seasonStat.obp != null ? Number(seasonStat.obp)
                        : ((seasonStat.ops != null && seasonStat.slg != null)
                            ? Number(seasonStat.ops) - Number(seasonStat.slg) : null))
                    : null,
                statSource: hasReal ? ('Real ' + seasonYear() + ' season') : null,
                speed: 1.0, stealRate: 0.09, stealSuccess: 0.75,
                acc: evNewBat(), isBench: true, injuryPenalty: 0
            };
        });
    }
    // Test-only: a synthetic bench so the offline roster-legality fuzzer can force
    // substitutions (real benches only exist in-browser with live rosters). Not used
    // by the product; exposed via _engine for validate-roster-state.cjs.
    function makeSyntheticBench(prefix, n, offense) {
        var out = [];
        for (var i = 0; i < n; i++) {
            var v = evSyntheticVector(offense || 100, 6);
            out.push({
                pid: prefix + '_bench' + i,
                baseVec: v, baseVecVsL: v, baseVecVsR: v,
                playerName: prefix + ' Bench ' + (i + 1), name: prefix + ' Bench ' + (i + 1) + ' (PH)', rawPos: 'PH',
                realAvg: 0.245, realOps: 0.700, statSource: 'synthetic',
                speed: 0.95, stealRate: 0.09, stealSuccess: 0.75, acc: evNewBat(), isBench: true, injuryPenalty: 0
            });
        }
        return out;
    }
    // Apply an outcome-vector penalty to an injured-but-still-playing batter.
    function elApplyInjuryVector(v, penalty) {
        if (!penalty) return v;
        // Shift probability mass from hits toward outs; leave BB/K structure alone.
        var out = {};
        for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) out[k] = v[k];
        ['b1', 'b2', 'b3', 'hr'].forEach(function (h) { if (out[h]) { out.out = (out.out || 0) + out[h] * penalty; out[h] *= (1 - penalty); } });
        return out;
    }
    function evPlayHalf(side, pitcher, random, endLead, defSide, log, placeRunner) {
        var lineup = side.lineup, outs = 0, bases = [null, null, null], runs = 0, errors = 0;
        // SCORING_EVENT_LOG_20260703: when `log` is provided (only for the single
        // displayed game, never the win-probability samples) record each notable event
        // — HR, XBH, SB/CS, sacrifice, HBP — with the inning, batter/runner, responsible
        // pitcher, outs and RBI, so the box score can render a real play-by-play detail
        // section instead of one run-on sentence. No effect on the simulation math.
        function bname(slot) { var p = lineup[slot]; return (p && (p.playerName || String(p.name || '').replace(/\s*\([^)]*\)\s*$/, ''))) || ''; }
        function logEvent(e) { if (!log) return; e.inning = log.inning; e.half = log.half; e.team = log.teamAbbr; log.events.push(e); }
        // TMR_EVENTLOG_20260723: structured emission. `log.el` is the authoritative
        // event log; `log.events` remains the legacy scoring list so the existing
        // renderers keep working while the reducers are shadow-compared.
        var el = log && log.el ? log.el : null;
        function baseSnapshot() {
            return [
                bases[0] !== null ? bases[0] : null,
                bases[1] !== null ? bases[1] : null,
                bases[2] !== null ? bases[2] : null
            ];
        }
        function pitcherRefs() {
            return [
                bp[0] ? bp[0].name : null,
                bp[1] ? bp[1].name : null,
                bp[2] ? bp[2].name : null
            ];
        }
        function elScore(extraRuns) {
            var mine = (log ? (log.runsBefore || 0) : 0) + runs + (extraRuns || 0);
            var theirs = log ? (log.oppScore || 0) : 0;
            return log && log.battingTeam === 'home'
                ? { away: theirs, home: mine }
                : { away: mine, home: theirs };
        }
        function elEmit(type, fields) {
            if (!el) return null;
            var e = {
                eventType: type,
                inning: log.inning, half: log.half,
                battingTeam: log.battingTeam, fieldingTeam: log.battingTeam === 'home' ? 'away' : 'home',
                battingTeamAbbr: log.teamAbbr, fieldingTeamAbbr: log.defAbbr,
                pitcherId: pitcher ? pitcher.name : null
            };
            for (var k in fields) if (Object.prototype.hasOwnProperty.call(fields, k)) e[k] = fields[k];
            return elPush(el, e);
        }
        // ---- Stage 3: in-game substitutions (batting side) -------------------
        // Swap the occupant of a batting-order slot. The base runners reference the
        // SLOT, not the player, so a runner already on base simply becomes the new
        // occupant — which is exactly a pinch runner. The outgoing player is marked
        // removed and can never legally re-enter. Returns the incoming batter.
        function elPullBench(preferPos) {
            var pool = side.bench || [];
            if (!pool.length) return null;
            // Prefer a bench player who covers the vacated position; else best OPS.
            var idx = -1;
            if (preferPos) {
                for (var i = 0; i < pool.length; i++) {
                    if (String(pool[i].rawPos || '').toUpperCase() === String(preferPos).toUpperCase()) { idx = i; break; }
                }
            }
            if (idx < 0) {
                idx = 0; var best = -1;
                pool.forEach(function (p, i) { var o = p.realOps != null ? p.realOps : 0.7; if (o > best) { best = o; idx = i; } });
            }
            return pool.splice(idx, 1)[0];
        }
        function elSwapSlot(slot, role, reason, opts) {
            if (!el || !side.bench || !side.bench.length) return null;
            var outgoing = lineup[slot];
            var incoming = (opts && opts.incoming) || elPullBench(outgoing && outgoing.rawPos);
            if (!incoming) return null;
            // Legality: never re-use a player already used or removed. Pull it back
            // out of the failed splice so the bench player is not silently lost.
            if (incoming.pid && (side.usedPids[incoming.pid] || side.removedPids[incoming.pid])) { if (side.bench.indexOf(incoming) < 0) side.bench.push(incoming); return null; }
            lineup[slot] = incoming;
            side.lineupSlots[slot].push(incoming);
            if (outgoing && outgoing.pid) {
                side.removedPids[outgoing.pid] = true;
                // POS_PITCHER_PID_SYNC_20260727: the emergency position-player-
                // pitcher (evMakePositionPitcher) is a separate pitcher-shaped
                // object built from this same lineup entry, sharing its pid but
                // otherwise untracked by removedPids/usedPids. Without this, a
                // player pulled here as a BATTER (injury/ejection) could stay an
                // eligible active PITCHER on defSide.posPitcher - removed from the
                // lineup but still "on the mound" is an inconsistent state.
                if (side.posPitcher && side.posPitcher.pid && side.posPitcher.pid === outgoing.pid) side.posPitcher.removed = true;
            }
            if (incoming.pid) side.usedPids[incoming.pid] = true;
            side.subCount = (side.subCount || 0) + 1;
            var roleLabel = role === 'PH' ? 'Pinch Hitter' : role === 'PR' ? 'Pinch Runner' : role === 'INJ' ? 'Injury Replacement' : role === 'EJ' ? 'Ejection Replacement' : 'Defensive Substitution';
            elEmit(EL_TYPES.SUB, {
                subjectTeam: log.battingTeam,
                baseStateBefore: baseSnapshot(), baseStateAfter: baseSnapshot(),
                runnerPitcher: pitcherRefs(),
                outsBefore: outs, outsAfter: outs,
                scoreBefore: elScore(), scoreAfter: elScore(),
                substitutionData: {
                    out: outgoing ? (outgoing.playerName || outgoing.name) : null,
                    in: incoming.playerName || incoming.name,
                    role: role, slot: slot, position: incoming.rawPos || null, reason: reason || roleLabel
                },
                result: { code: 'SUB', detail: roleLabel + ': ' + (incoming.playerName || incoming.name) + ' replaces ' + (outgoing ? (outgoing.playerName || outgoing.name) : 'starter') + ' (batting ' + (slot + 1) + ')' + (reason ? ' — ' + reason : '') },
                runsScored: [], rbi: 0
            });
            return incoming;
        }
        // ---- Stage 3: injuries (batting side) --------------------------------
        // INJURY_EVENT_FLAG_20260727: elMaybeInjury returns false both when no
        // injury rolled at all AND when a minor injury rolled but the player
        // stayed in (sev.remains) - a caller checking only the boolean can't tell
        // those apart. el.lastInjuryFired flags "a roll happened this call" so the
        // same-PA ejection check below can require a genuinely clean PA, not just
        // "wasn't removed" (which was letting a played-through injury AND an
        // ejection both land on the same player in the same plate appearance).
        function elMaybeInjury(slot, mechanism, baseRate) {
            el && (el.lastInjuryFired = false);
            if (!el) return false;
            // INJURY_GAME_CAP_20260727: unlike errors (ERROR_GAME_CAP), injuries had
            // no per-team-game ceiling - each roll was an independent Bernoulli trial
            // with no memory, and extra innings double the exposure window with no
            // compensating limit. Mirrors the same real-world-rarity reasoning as the
            // error cap: multiple injuries to one team in one game is a genuine
            // (rare) real thing, but should stay bounded, not compound unboundedly
            // in a long/chaotic game.
            if ((side.injuries || []).length >= INJURY_GAME_CAP) return false;
            var mult = (typeof window !== 'undefined' && Number(window.__EL_INJURY_MULT)) || 1;
            if (random() >= baseRate * mult) return false;
            var victim = lineup[slot];
            if (!victim || (victim.pid && side.removedPids[victim.pid])) return false;
            el.lastInjuryFired = true;
            var sev = elInjurySeverity(random);
            var area = elBodyArea(mechanism, random);
            var vname = victim.playerName || victim.name;
            var replacement = null;
            if (!sev.remains) {
                var repl = elSwapSlot(slot, 'INJ', vname + ' (' + area + ')');
                replacement = repl ? (repl.playerName || repl.name) : null;
                // No bench left: the player must stay in under official rules.
                if (!repl) { sev.remains = true; sev.outcome = 'no available replacement; forced to remain in the game'; }
            } else if (sev.penalty) {
                victim.injuryPenalty = Math.max(victim.injuryPenalty || 0, sev.penalty);
            }
            var rec = {
                player: vname, team: log.teamAbbr, inning: log.inning, half: log.half,
                mechanism: mechanism, bodyArea: area, severity: sev.severity, outcome: sev.outcome,
                remains: sev.remains, missedGames: sev.missedGames, replacement: replacement, side: 'batting'
            };
            side.injuries.push(rec);
            elEmit(EL_TYPES.INJURY, {
                subjectTeam: log.battingTeam,
                batterId: vname, batterSlot: slot,
                baseStateBefore: baseSnapshot(), baseStateAfter: baseSnapshot(),
                runnerPitcher: pitcherRefs(), outsBefore: outs, outsAfter: outs,
                scoreBefore: elScore(), scoreAfter: elScore(),
                injuryData: rec,
                result: { code: 'INJURY', detail: vname + ' — ' + mechanism + '; ' + area + ' (' + sev.severity + '). ' + sev.outcome + (replacement ? '. ' + replacement + ' enters.' : '') },
                runsScored: [], rbi: 0
            });
            return !sev.remains;
        }
        // ---- Stage 3: ejections (batting side) -------------------------------
        function elMaybeEjection(slot, trigger, baseRate) {
            if (!el) return false;
            var mult = (typeof window !== 'undefined' && Number(window.__EL_EJECT_MULT)) || 1;
            if (random() >= baseRate * mult) return false;
            var isManager = random() < EL_EJECT.managerShare;
            var cause = EL_EJECT_CAUSES[Math.floor(random() * EL_EJECT_CAUSES.length)];
            if (isManager) {
                if (side.managerEjected) return false;
                side.managerEjected = true;
                var mrec = { person: (side.team && side.team.abbreviation ? side.team.abbreviation + ' manager' : 'Manager'), personType: 'manager', cause: cause, team: log.teamAbbr, inning: log.inning, half: log.half, replacement: 'bench coach assumes strategy' };
                side.ejections.push(mrec);
                elEmit(EL_TYPES.EJECTION, {
                    subjectTeam: log.battingTeam,
                    baseStateBefore: baseSnapshot(), baseStateAfter: baseSnapshot(), runnerPitcher: pitcherRefs(),
                    outsBefore: outs, outsAfter: outs, scoreBefore: elScore(), scoreAfter: elScore(),
                    ejectionData: mrec,
                    result: { code: 'EJECTION', detail: mrec.person + ' ejected — ' + cause + '. Bench coach assumes in-game strategy.' },
                    runsScored: [], rbi: 0
                });
                return false; // manager ejection does not remove a player
            }
            var victim = lineup[slot];
            if (!victim || (victim.pid && side.removedPids[victim.pid])) return false;
            var vname = victim.playerName || victim.name;
            var repl = elSwapSlot(slot, 'EJ', vname + ' ejected (' + cause + ')');
            var erec = { person: vname, personType: 'player', cause: cause, team: log.teamAbbr, inning: log.inning, half: log.half, replacement: repl ? (repl.playerName || repl.name) : null };
            side.ejections.push(erec);
            elEmit(EL_TYPES.EJECTION, {
                subjectTeam: log.battingTeam,
                batterId: vname, batterSlot: slot,
                baseStateBefore: baseSnapshot(), baseStateAfter: baseSnapshot(), runnerPitcher: pitcherRefs(),
                outsBefore: outs, outsAfter: outs, scoreBefore: elScore(), scoreAfter: elScore(),
                ejectionData: erec,
                result: { code: 'EJECTION', detail: vname + ' ejected by the umpire — ' + cause + (repl ? '. ' + (repl.playerName || repl.name) + ' enters.' : '. No replacement available.') },
                runsScored: [], rbi: 0
            });
            return !!repl;
        }
        // ---- Stage 3: pitcher injury / ejection (fielding side) --------------
        // Checked once per half-inning entry (~one appearance touch). On removal the
        // next bullpen arm enters; an ejected pitcher can never return. Bases are
        // empty at a half boundary, so there are no inherited runners to charge.
        function elMaybePitcherEvent() {
            if (!el || !defSide || !Array.isArray(defSide.pitchers)) return;
            var arms = defSide.pitchers, idx = arms.indexOf(pitcher);
            if (idx < 0 || idx >= arms.length - 1) return; // no arm available to replace him
            // NO_ZERO_WORK_LINE_20261030: a reliever who has not yet faced a batter
            // cannot leave on this check; he would carry a 0 BF / 0 out box line
            // (seed recon-962). His appearance is checked at his next boundary.
            if (workloadV2() && ((pitcher.acc && pitcher.acc.bf) || 0) === 0) return;
            var injMult = (typeof window !== 'undefined' && Number(window.__EL_INJURY_MULT)) || 1;
            var ejMult = (typeof window !== 'undefined' && Number(window.__EL_EJECT_MULT)) || 1;
            var injured = random() < EL_INJURY.perPitcherAppearance * injMult;
            var ejected = !injured && random() < EL_EJECT.perCloseCallPa * 3 * ejMult;
            if (!injured && !ejected) return;
            var subjectTeam = log.battingTeam === 'home' ? 'away' : 'home';
            var outgoing = pitcher;
            var pname = String(outgoing.name).replace(/\s*\((LHP|RHP)\)$/, '');
            if (workloadV2()) {
                // REENTRY_FIX_20261023: idx + 1 could be an arm who had already
                // pitched and been replaced (illegal re-entry), or the closer in
                // the 5th. Same choice a manager makes for any unplanned change.
                var injLead = Number.isFinite(defSide._defLeadAtHalf) ? defSide._defLeadAtHalf - runs : null;
                var repl = evUnusedReliefArm(defSide, !closerEntryOk(defSide, sumOuts(defSide), injLead, true), sumOuts(defSide) < 18);
                if (!repl) { outgoing.removed = true; var dpa = evDepthArm(defSide); outgoing.removed = false; if (dpa && dpa !== outgoing && !dpa.removed && (dpa.acc.bf || 0) === 0) repl = dpa; }
                if (!repl) return;
                pitcher = repl;
                pitcher._apptStartHits = pitcher.acc.h; pitcher._apptStartRuns = pitcher.acc.r; pitcher._apptStartBf = pitcher.acc.bf;
                apptStartHits = pitcher.acc.h; apptRuns = 0;
                var ri = arms.indexOf(repl);
                if (repl !== defSide.depthArm) defSide.minArmIdx = Math.max(defSide.minArmIdx || 0, ri);
            } else {
                pitcher = arms[idx + 1];
                defSide.minArmIdx = Math.max(defSide.minArmIdx || 0, idx + 1);
            }
            if (outgoing.pid) defSide.removedPids && (defSide.removedPids[outgoing.pid] = true);
            outgoing.removed = true;
            if (workloadV2()) outgoing._exitReason = injured ? 'injury' : 'ejection';
            if (injured) {
                var sev = elInjurySeverity(random);
                var area = elBodyArea('pitching', random);
                var rec = { player: pname, team: log.defAbbr, inning: log.inning, half: log.half, mechanism: 'pitching motion', bodyArea: area, severity: sev.severity, outcome: 'removed from the game', remains: false, missedGames: sev.missedGames, replacement: String(pitcher.name).replace(/\s*\((LHP|RHP)\)$/, ''), side: 'pitching' };
                defSide.injuries.push(rec); // always initialized in evSimGame's per-game reset - not lazy
                elEmit(EL_TYPES.INJURY, {
                    subjectTeam: subjectTeam,
                    baseStateBefore: baseSnapshot(), baseStateAfter: baseSnapshot(), runnerPitcher: pitcherRefs(),
                    outsBefore: outs, outsAfter: outs, scoreBefore: elScore(), scoreAfter: elScore(),
                    injuryData: rec,
                    result: { code: 'INJURY', detail: pname + ' (P) — pitching motion; ' + area + ' (' + sev.severity + '). Removed from the game. ' + rec.replacement + ' enters.' },
                    runsScored: [], rbi: 0
                });
            } else {
                var cause = EL_EJECT_CAUSES[Math.floor(random() * EL_EJECT_CAUSES.length)];
                var erec = { person: pname, personType: 'pitcher', cause: cause, team: log.defAbbr, inning: log.inning, half: log.half, replacement: String(pitcher.name).replace(/\s*\((LHP|RHP)\)$/, '') };
                defSide.ejections.push(erec); // always initialized in evSimGame's per-game reset - not lazy
                elEmit(EL_TYPES.EJECTION, {
                    subjectTeam: subjectTeam,
                    baseStateBefore: baseSnapshot(), baseStateAfter: baseSnapshot(), runnerPitcher: pitcherRefs(),
                    outsBefore: outs, outsAfter: outs, scoreBefore: elScore(), scoreAfter: elScore(),
                    ejectionData: erec,
                    result: { code: 'EJECTION', detail: pname + ' (P) ejected — ' + cause + '. ' + erec.replacement + ' enters.' },
                    runsScored: [], rbi: 0
                });
            }
            elEmit(EL_TYPES.SUB, {
                subjectTeam: subjectTeam,
                baseStateBefore: baseSnapshot(), baseStateAfter: baseSnapshot(), runnerPitcher: pitcherRefs(),
                outsBefore: outs, outsAfter: outs, scoreBefore: elScore(), scoreAfter: elScore(),
                substitutionData: { out: pname, in: String(pitcher.name).replace(/\s*\((LHP|RHP)\)$/, ''), role: 'P', reason: injured ? 'injury' : 'ejection', inheritedRunners: 0, midInning: false },
                result: { code: 'PITCHING_CHANGE', detail: 'Pitching Change: ' + String(pitcher.name).replace(/\s*\((LHP|RHP)\)$/, '') + ' replaces ' + pname + ' (' + (injured ? 'injury' : 'ejection') + ')' },
                runsScored: [], rbi: 0
            });
        }
        // bp[k] = the pitcher responsible for the runner on base k (the arm that put him
        // there). Inherited runners that score charge THAT pitcher, not whoever is on the
        // mound when they cross — the correct rule once mid-inning changes exist.
        var bp = [null, null, null];
        // bu[k] = true when the runner on base k reached (at any point earlier this
        // inning, via error) such that his own run must always score unearned,
        // regardless of what later play brings him home. EARNED_RUN_CHAIN_20260727:
        // previously only a run scoring in the SAME PA as the error was unearned; a
        // runner who reached on an error and scored two batters later via a clean
        // hit was wrongly charged earned. bu[] rides along with bases[]/bp[] through
        // every shift/advance so the taint survives until he scores or is put out.
        var bu = [false, false, false];
        // EXTRA_INNING_RUNNER_20261023: the automatic runner on second. The
        // removal note above (EXTRA_INNINGS_RULE_REMOVAL_20260727) was wrong: MLB
        // made the rule permanent for the regular season in 2023 and it is in
        // force today; it does not apply in the postseason. Measured on statsapi
        // linescores, 64-75% of 2021-2025 regular season extra-inning games ended
        // in the 10th and none of 2024-2025's 426 reached the 15th; without the
        // runner the engine ended 37% in the 10th and sent 9.5% to the 15th or
        // later, which is also what emptied bullpens and put position players on
        // the mound in tie games. The runner is the batter before the leadoff
        // man, charged to the pitcher on the mound, and unearned if he scores.
        if (placeRunner) {
            var prSlot = ((side.idx || 0) + 8) % 9;
            bases[1] = prSlot; bp[1] = pitcher; bu[1] = true; evStampAppearance(pitcher);
            side.placedRunners = (side.placedRunners || 0) + 1;
            elEmit(EL_TYPES.PLACED_RUNNER, {
                runnerId: bname(prSlot), base: '2nd',
                baseStateBefore: [null, null, null], baseStateAfter: baseSnapshot(),
                runnerPitcher: pitcherRefs(),
                outsBefore: 0, outsAfter: 0,
                scoreBefore: elScore(), scoreAfter: elScore(),
                result: { code: 'PLACED_RUNNER', detail: bname(prSlot) + ' placed on second base (extra-inning rule)' },
                runsScored: [], rbi: 0
            });
        }
        // Runs during this pitcher's appearance. Under the flag this spans the
        // whole appearance rather than restarting each half-inning; see
        // APPEARANCE_SCOPED_HOOK_20260827 below.
        var apptRuns = (workloadV2() && pitcher && pitcher.acc && pitcher._apptStartRuns !== undefined)
            ? (pitcher.acc.r - pitcher._apptStartRuns)
            : 0;
        // HIT_HOOK_20260826: hits allowed during this appearance, as a snapshot
        // difference rather than a fifth counter threaded through the four sites
        // that credit a hit. See maybeChange for why runs alone were not enough.
        /**
         * APPEARANCE_SCOPED_HOOK_20260827 -- count an appearance, not a frame.
         *
         * These two counters were re-snapshotted at the top of EVERY half-inning,
         * so a reliever who worked two innings had his hit and run totals reset
         * between them. The hook that pulls a reliever at four hits therefore
         * never saw four: three in one inning and three in the next read as three
         * and three.
         *
         * That is how the 12,000-game suite found pitchers with five or more hits
         * allowed, no runs, and two innings or less -- a line that appears zero
         * times in 20,865 real relief appearances. The hits were real; the pull
         * that should have followed them never came.
         *
         * The snapshot now lives on the pitcher, set once when he enters, so it
         * survives the half-inning boundary the way an appearance does.
         */
        if (workloadV2() && pitcher && pitcher.acc && pitcher._apptStartHits === undefined) {
            pitcher._apptStartHits = pitcher.acc.h;
            pitcher._apptStartRuns = pitcher.acc.r;
            pitcher._apptStartBf = pitcher.acc.bf;
        }
        var apptStartHits = (workloadV2() && pitcher && pitcher._apptStartHits !== undefined)
            ? pitcher._apptStartHits
            : ((pitcher && pitcher.acc) ? pitcher.acc.h : 0);
        // Batters faced in the current appearance. The three-batter minimum makes
        // this a rule, not a preference: since 2020 a pitcher must face three men
        // or finish the inning, so no change below is allowed before it.
        var apptStartBf = (pitcher && pitcher.acc) ? pitcher.acc.bf : 0;
        // Per-event run ledger: every run is recorded with the runner, whether it
        // was earned, which pitcher is charged, and whether it is an RBI. The
        // batting table, pitching table, RBI notes and play-by-play all read this
        // one ledger, so they cannot disagree.
        var evRuns = [];
        // WALKOFF_RUNS_20261031: once the winning run has scored in the home half
        // of the last inning the game is over (Rule 5.08); later runners on the
        // same play do not score unless the ball left the park. 12 of 134 seeded
        // walk-offs had counted two or three runs on a double or single.
        var hrPlay = false, forceAt = null, held = [];
        function brMask() { return (bases[0] !== null ? 1 : 0) + (bases[1] !== null ? 2 : 0) + (bases[2] !== null ? 4 : 0); }
        // moves every runner by the measured table. batter >= 0: a forced runner who did not move was put out and the batter is on first in his place
        // (he takes over that runner's pitcher and earned status, as the scoring rules do). Returns runs batted in.
        function brMove(table, key, batter, rbiOk) {
            var L = BR_T[table][key], n = 0; if (!L) return 0;
            var u = random(), j = 0; while (j < L.length - 1 && (u -= L[j][1]) >= 0) j++;
            var d = L[j][0], M = [], k, i;
            for (k = 2; k >= 0; k--) if (bases[k] !== null) M.push({ p: k + 1, s: bases[k], q: bp[k], u: bu[k] });
            if (batter >= 0 && d.charAt(d.length - 1) === '1') {
                for (i = 0; i < M.length; i++) {
                    if (+d.charAt(i) === M[i].p && M.length - i === M[i].p) { var x = M.splice(i, 1)[0]; forceAt = ['second', 'third', 'home'][x.p - 1]; M.push({ p: 0, s: batter, q: x.q, u: x.u }); break; }
                }
            }
            for (k = 0; k < 3; k++) { bases[k] = null; bp[k] = null; bu[k] = false; }
            for (i = 0; i < M.length; i++) {
                k = +d.charAt(i);
                if (k === 4) { if (score(M[i].s, !M[i].u, M[i].q, rbiOk) !== false) n++; }
                else { bases[k - 1] = M[i].s; bp[k - 1] = M[i].q; bu[k - 1] = M[i].u; }
            }
            return rbiOk ? n : 0;
        }
        // a fielding or throwing error that moves every runner up one base: unearned, no run batted in
        function brErrorAdvance() {
            if (bases[2] !== null) score(bases[2], false, bp[2], false);
            bases[2] = bases[1]; bp[2] = bp[1]; bu[2] = bu[1]; bases[1] = bases[0]; bp[1] = bp[0]; bu[1] = bu[0]; bases[0] = null; bp[0] = null; bu[0] = false;
            errors++; defSide.gameErrors = (defSide.gameErrors || 0) + 1;
        }
        // runners still moving when the winning run scored stop on the bases in the order they started, nobody behind his own base
        function holdRunners(before) {
            var M = held.map(function (h) { return { s: h[0], q: h[1], u: h[2], b: 3 }; }), top = 4, k;
            for (k = 0; k < 3; k++) { if (bases[k] !== null) M.push({ s: bases[k], q: bp[k], u: bu[k], b: k + 1 }); bases[k] = null; bp[k] = null; bu[k] = false; }
            M.sort(function (x, y) { return before.indexOf(y.s) - before.indexOf(x.s); }); // the batter is not in before and comes last
            M.forEach(function (m, i) { top = Math.min(Math.max(m.b, M.length - i), top - 1); bases[top - 1] = m.s; bp[top - 1] = m.q; bu[top - 1] = m.u; });
            held = [];
        }
        function score(slot, earned, resp, rbiCredited) {
            if (workloadV2() && !hrPlay && endLead !== undefined && endLead !== null && runs > endLead) { held.push([slot, resp || pitcher, !earned]); return false; }
            lineup[slot].acc.r++; runs++; apptRuns++;
            var rp = resp || pitcher; rp.acc.r++; if (earned) rp.acc.er++;
            // Inherited runner scored: charged to the arm that put him on, but it
            // happened on the current pitcher's watch. Both facts are recorded.
            if (rp !== pitcher && pitcher) pitcher.acc.irs = (pitcher.acc.irs || 0) + 1;
            evRuns.push({
                runnerSlot: slot, runnerId: bname(slot), earned: !!earned,
                chargedPitcherId: rp ? rp.name : null,
                rbiCredited: rbiCredited !== false
            });
        }
        // MID_INNING_CHANGE_20260628: real managers pull a reliever (and a shelled
        // starter) mid-inning when the crooked number grows. The engine otherwise only
        // changes arms between innings, leaving relievers with no partial innings and too
        // few pitchers used in rough games. Walk the same bridge->setup->closer sequence
        // evActivePitcher uses; the next arm inherits the runners (charged to the arm that
        // allowed them via bp). Fires only on real damage, so run totals stay calibrated.
        function maybeChange() {
            if (!defSide || !Array.isArray(defSide.pitchers)) return;
            var arms = defSide.pitchers, idx = arms.indexOf(pitcher);
            if (idx < 0) return;
            if (workloadV2()) { maybeChangeV2(arms, idx); return; }
            /**
             * LAST_ARM_POSITION_PLAYER_20260827 -- somebody has to take the ball.
             *
             * The last man in the sequence could never be relieved, so when he was
             * being destroyed he stayed in and kept being destroyed. The 12,000-game
             * realism suite caught the consequence on a classic-era matchup: a
             * one-inning reliever who allowed TEN hits, past anything in 12,782 real
             * relief appearances, where the maximum is seven.
             *
             * Real baseball has an answer for a bullpen with nothing left, and this
             * engine already implements it: a position player on the mound. It was
             * only reachable at an inning boundary while trailing by eight or more,
             * which is the blowout case, not the being-shelled-right-now case.
             *
             * The threshold is deliberately higher than for an ordinary change. This
             * is an emergency, not a matchup decision.
             */
            var lastArm = idx >= arms.length - 1;
            if (lastArm) {
                if (!workloadV2()) return; // no arm available to replace him
                var lastHits = (pitcher && pitcher.acc) ? pitcher.acc.h - apptStartHits : 0;
                // Held to the SAME standard as any other reliever, not a laxer
                // one. The first version used 5 runs or 6 hits, and the
                // 12,000-game suite showed why that is wrong: one-inning
                // relievers allowed five or more hits at 1.95% against a real
                // 0.54%, with outings of nine and twelve hits, because the last
                // arm absorbed whatever the deeper bullpen routed to him. A
                // manager out of pitchers does not raise his tolerance for being
                // hit; he sends a hitter to the mound.
                if (!(apptRuns >= 3 || lastHits >= 4)) return;
                var emergency = evMakePositionPitcher(defSide);
                // Never the same man twice. evMakePositionPitcher tracks who has
                // been used, but a null pid on a synthetic lineup collapses that
                // key, so the list itself is the authority: an object already on
                // the staff is not added again. Without this the box score carried
                // one player as two pitchers.
                if (!emergency) return;
                if (defSide.pitchers.indexOf(emergency) !== -1) emergency = null;
                if (emergency) {
                    for (var pz = 0; pz < defSide.pitchers.length; pz++) {
                        if (defSide.pitchers[pz].name === emergency.name) { emergency = null; break; }
                    }
                }
                /**
                 * NEVER_LEAVE_HIM_IN_20260827. If no NEW position player is
                 * available, use one already on the staff rather than returning.
                 *
                 * Returning was a deadlock. On curated historical lineups the
                 * players carry no pid and no playerName, so the used-player key
                 * collapses to one value: after a single emergency the pool reads
                 * as exhausted, the name check then matches the man already
                 * pitching, and the last arm became unrelievable again. That is
                 * how a one-inning reliever reached nine hits in the 12,000-game
                 * suite after the earlier fix.
                 *
                 * Leaving a pitcher in past the point a manager would act produces
                 * a line real baseball has never recorded. Reusing an arm that is
                 * already in the game is legal and is the lesser wrong.
                 */
                if (!emergency) {
                    for (var pq = defSide.pitchers.length - 1; pq >= 0; pq--) {
                        var alt = defSide.pitchers[pq];
                        if (alt !== pitcher && alt.isPositionPlayer && !alt.removed) { emergency = alt; break; }
                    }
                }
                if (!emergency) return;
                if (defSide.pitchers.indexOf(emergency) === -1) {
                defSide.pitchers.push(emergency);
                defSide.posPitcherIdx = defSide.pitchers.length - 1;
                defSide.posPitcher = emergency;
                }
            }
            var threshold = idx === 0 ? 5 : 3; // shelled starter: 5 runs; reliever: 3
            // HIT_HOOK_20260826: pull on BASERUNNERS too, not only on runs.
            //
            // A reliever can be hit hard without conceding three runs: singles
            // that strand, hits that score one at a time, a rally that ends on a
            // double play. Runs were the only trigger, so the engine left those
            // arms in and produced one-inning relief appearances of five, six,
            // even eight hits.
            //
            // Measured against real baseball, 300 games of MLB 2024, 1,483
            // one-inning relief appearances:
            //     real   0.34% allowed 5+ hits, worst 6
            //     engine 2.04% allowed 5+ hits, worst 8
            // Six times too often. A manager pulls a reliever being squared up
            // whether or not the runs have come home yet, and now so does this.
            var apptHits = (pitcher && pitcher.acc) ? pitcher.acc.h - apptStartHits : 0;
            var hitThreshold = idx === 0 ? 7 : 4;
            /**
             * MID_INNING_LEVERAGE_20260827 -- the change a manager makes when
             * nothing has gone wrong yet.
             *
             * The hook above fires on damage. Real managers also change arms
             * mid-inning with the game still in hand, and the evidence that the
             * engine does not is in the outing lengths: a real third reliever's
             * appearance runs 1/3/4 outs at the tenth, fiftieth and ninetieth
             * percentile, and the simulated one runs 3/3/9. A one-out appearance
             * is not a short outing -- it is an arm brought in DURING an inning to
             * finish it, which this engine essentially never did. So it used too
             * few pitchers and left each in too long.
             *
             * Two situations, both deterministic, no dice:
             *
             *   the starter is past his outing target or his pitch limit, a
             *   runner is on, and the inning is not over -- the classic "he
             *   started the sixth, gave up a hit, and that was that"
             *
             *   a reliever has satisfied the three-batter minimum, has men on
             *   base, and the game is within three runs
             *
             * The three-batter minimum is a real rule and is enforced, so nothing
             * here produces a change baseball would not allow.
             */
            var leverage = false;
            if (workloadV2()) {
                var apptBf = (pitcher && pitcher.acc) ? pitcher.acc.bf - apptStartBf : 0;
                var onBase = bases[0] !== null || bases[1] !== null || bases[2] !== null;
                if (idx === 0) {
                    var spOutsNow = (pitcher.acc && pitcher.acc.outs) || 0;
                    var spPitches = (pitcher.acc && pitcher.acc.pitches) || 0;
                    var target = defSide.starterOutsGame || defSide.starterOuts || 16;
                    leverage = onBase && apptBf >= 3
                        && (spOutsNow >= target || spPitches >= (defSide.postseason ? POSTSEASON_PITCH_LIMIT : STARTER_PITCH_LIMIT));
                } else {
                    var margin = Math.abs((endLead == null ? 0 : endLead));
                    // A reliever is not lifted merely because runners are standing
                    // there -- inherited runners are the previous man's doing. He
                    // comes out when HE has put someone on, in a game close enough
                    // to matter, having satisfied the three-batter minimum. Without
                    // the "against him" clause the first arm out of the pen was
                    // hooked after three batters almost every time and worked 2.67
                    // outs against a real 3.93.
                    // The FIRST arm out of the pen is given a longer leash: real
                    // first relievers work 3.93 outs, often two full innings, and
                    // pulling him at the three-batter minimum is what kept the
                    // simulated figure near three.
                    var minBf = idx === 1 ? 5 : 3;
                    leverage = onBase && apptBf >= minBf && margin <= 2
                        && (apptHits >= 1 || apptRuns >= 1)
                        && idx < arms.length - 1;
                }
            }
            if (apptRuns >= threshold || apptHits >= hitThreshold || leverage) {
                var outgoing = pitcher;
                outgoing.removed = true; // mid-inning pull - can never return this game
                var nextIdx = lastArm ? defSide.posPitcherIdx : idx + 1;
                pitcher = defSide.pitchers[nextIdx]; apptRuns = 0;
                apptStartHits = (pitcher && pitcher.acc) ? pitcher.acc.h : 0;
                if (pitcher) { pitcher._apptStartHits = apptStartHits; pitcher._apptStartRuns = pitcher.acc.r; }
                defSide.minArmIdx = Math.max(defSide.minArmIdx || 0, nextIdx); defSide.midChanges = (defSide.midChanges || 0) + 1;
                // The incoming arm inherits whoever is on base; bp[] already charges
                // those runners to the pitcher who put them there.
                var inheritedCount = bases.filter(function (x) { return x !== null; }).length;
                pitcher.acc.ir = (pitcher.acc.ir || 0) + inheritedCount;
                pitcher._inheritedSlots = bases.slice();
                elEmit(EL_TYPES.SUB, {
                    baseStateBefore: baseSnapshot(), baseStateAfter: baseSnapshot(),
                    runnerPitcher: pitcherRefs(),
                    outsBefore: outs, outsAfter: outs,
                    scoreBefore: elScore(), scoreAfter: elScore(),
                    substitutionData: { out: outgoing.name, in: pitcher.name, role: 'P', reason: 'pitching change', inheritedRunners: inheritedCount, midInning: true },
                    result: { code: 'PITCHING_CHANGE', detail: 'Pitching Change: ' + pitcher.name + ' replaces ' + outgoing.name + (inheritedCount ? ' with ' + inheritedCount + ' on base' : '') },
                    runsScored: [], rbi: 0
                });
            }
        }
        /**
         * MID_INNING_MANAGER_20261023 -- the mid-inning change, decided the way a
         * manager decides it: first WHETHER (damage, pitch count, leverage), then
         * WHO, from the arms that are actually appropriate right now.
         *
         * The previous rule always handed the ball to the next rung of the
         * ladder (idx + 1). The top rung is the closer, so a 7th-inning change
         * from the setup man brought the closer in, and the floor ratchet then
         * kept him out there inning after inning: Trevor Megill, 2 2/3 IP and 41
         * pitches in World Series Game 1. On real-data sims of that matchup 25%
         * of postseason closer outings began before the 8th and 20.7% ran 7+
         * outs, against 1.2% for 7+ outs on every 2022-2025 postseason game.
         *
         * Also fixed here, all measured on the same runs:
         *   the leverage test read `endLead`, which is null except in a home
         *   walk-off half, so every game counted as "within two" and relievers
         *   were lifted for leverage in blowouts;
         *   the three-batter minimum (a rule since 2020) was not applied to the
         *   damage hooks;
         *   batters faced this appearance was measured from the half-inning's
         *   first pitcher, so after one change a second was nearly impossible;
         *   with the ladder exhausted a position player was sent out in close
         *   games (8.3% of simulated World Series team-games decided by four or
         *   fewer). A depth reliever comes first now, and a position player only
         *   when trailing by eight or more (the boundary blowout rule's line), or
         *   as a true last resort.
         * Every change records the reason the engine acted on.
         */
        function maybeChangeV2(arms, idx) {
            var a = pitcher.acc;
            if (pitcher._apptStartBf === undefined) pitcher._apptStartBf = 0;
            var aBf = a.bf - pitcher._apptStartBf;
            var aHits = a.h - apptStartHits;
            var onBase = bases[0] !== null || bases[1] !== null || bases[2] !== null;
            var lead = Number.isFinite(defSide._defLeadAtHalf) ? defSide._defLeadAtHalf - runs : null;
            var outsNow = sumOuts(defSide);
            var reason = null, kind = null;
            if (idx === 0 && pitcher.role === 'SP') {
                var spLim = starterPitchLimit(defSide);
                var tgt = defSide.starterOutsGame || defSide.starterOuts || 16;
                // STARTER_HOOK_CALIBRATION_20261024: measured on 700 real 2025-26 games
                // (statsapi boxscores): starts with 5+ ER ended under 70 pitches in 48.6%
                // of simulated starts against a real 16.2%. The run and hit hooks now wait
                // for 70 pitches unless the damage is extreme (6+ runs, 8+ hits).
                // SHELLED_STARTER_LEASH_20261030: real managers let a starter who is
                // hit early wear it until his pitch count is up (real 5+ ER starts last
                // 12.7 outs and 83 pitches; only 16.2% end under 70 pitches). The 6-run
                // mid-inning hook and the 3-inning boundary hook below pulled them at
                // 10.3 outs / 71 pitches (41.8% under 70). Measured on 700 real 2025-26
                // matchups x 4, real rosters: 15.8% under 70, 5+ ER starts 11.5 outs /
                // 78 pitches, start (ER x length) distance to real 0.154 -> 0.136, runs,
                // hits and pitchers per game unchanged or closer.
                if (apptRuns >= 7 || (apptRuns >= 5 && (a.pitches || 0) >= 75)) { reason = 'removed after allowing ' + apptRuns + ' runs'; kind = 'damage'; }
                // STARTER_HIT_HOOK_20261030: managers lift a starter on runs and pitch
                // count, not on a hit tally. Real starts allowing 7 hits last 14.9 outs
                // (28% reach 6 innings) and 8+ hits 14.3 outs (22%); the 7-hit hook cut
                // the simulated ones to 13.9 and 11.9 outs and piled starts up at
                // exactly 7 hits (16% of starts against a real 10.6%). The early
                // knockout stays: inside the first two innings a starter who has given
                // up 6 runs or 7 hits is gone (no real start of 3 outs or fewer
                // allowed more than 7 hits in 1,400 2025-26 starts).
                else if (aHits >= 12 || ((a.outs || 0) < 6 && (apptRuns >= 6 || aHits >= 7))) { reason = 'removed after allowing ' + (apptRuns >= 6 && (a.outs || 0) < 6 ? apptRuns + ' runs' : aHits + ' hits'); kind = 'damage'; }
                else if (onBase && aBf >= 3 && (a.pitches || 0) >= spLim) { reason = 'pitch count (' + a.pitches + ') with a runner on'; kind = 'workload'; }
                // Past his planned length with a man on: lifted, unless he is
                // cruising and this manager rides a hot starter (the same test
                // that extends him at the inning boundary).
                else if (onBase && aBf >= 3 && (a.outs || 0) >= tgt && !(defSide._spRide && evStarterCruising(defSide, a)) && !evStarterHasGas(defSide, a)) { reason = 'planned workload reached (' + a.pitches + ' pitches) with a runner on'; kind = 'workload'; }
            } else if (pitcher.role === 'POS') {
                // In a blowout the position player normally finishes: nobody burns
                // a real arm to replace the man sent out to save the bullpen. But
                // he is not left out there to be hit forever either; real one-inning
                // relief lines (position players included) top out at 7 hits in
                // 12,782 appearances. Past 6 hits or 6 runs another position player
                // takes over (blowout) or the pen does (close game).
                var blowoutPos = lead !== null && lead <= -8;
                if ((!blowoutPos && (apptRuns >= 5 || aHits >= 6)) || (blowoutPos && (apptRuns >= 6 || aHits >= 6))) { reason = 'position player removed after allowing ' + (apptRuns >= 5 ? apptRuns + ' runs' : aHits + ' hits'); kind = 'damage'; }
            } else if (aBf >= 3) { // three-batter minimum
                var midCeil = RELIEF_PITCH_CEILING[pitcher.role] ? RELIEF_PITCH_CEILING[pitcher.role] + (pitcher._long ? LONG_RELIEF_EXTRA : 0) + (pitcher.role === 'CL' ? 5 : 8 + (pitcher._postseason ? 5 : 0)) - (pitcher.limited ? 12 : 0) : null;
                if (apptRuns >= 3) { reason = 'allowed ' + apptRuns + ' runs'; kind = 'damage'; }
                else if (aHits >= 4) { reason = 'allowed ' + aHits + ' hits'; kind = 'damage'; }
                else if (midCeil && pitcher.role !== 'BULK' && (onBase || pitcher.limited) && (a.pitches || 0) >= midCeil) { reason = 'reliever pitch count (' + a.pitches + ')'; kind = 'workload'; }
                // A closer is the best arm; nobody better is coming. He leaves on
                // damage, not on a leverage matchup.
                // Matchup changes are a late-inning tool: before the 6th the
                // man out there is expected to give length.
                // LEVERAGE_WINDOW_20261023: regular season from the 7th within a run,
                // October from the 6th within two. Measured: the wider regular
                // season window used 4.62 pitchers a team-game against a real
                // 4.21-4.26 (2023-2025), with 6+ pitchers in 22% of games (real 14%).
                else if (pitcher.role !== 'CL' && outsNow >= (defSide.postseason ? 15 : 18) && onBase && aBf >= (idx === 1 ? 5 : 3) && lead !== null && Math.abs(lead) <= (defSide.postseason ? 2 : 1) && (defSide.postseason || lead >= 0) && (aHits >= 1 || apptRuns >= 1)) {
                    reason = 'leverage change with runners on (' + (lead === 0 ? 'tie game' : (lead > 0 ? lead + '-run lead' : 'trailing by ' + (-lead))) + ')';
                    kind = 'leverage';
                }
            }
            // THE FOUR-OUT SAVE: in the 8th with a 1-3 run lead (0-3 in October)
            // and the tying run on base (any runner in October), the closer comes
            // in early. Real closers: 10.0% of 2025 regular season outings and
            // 31.5% of 2022-2025 postseason outings ran four or more outs.
            var forced = null;
            if (!reason && pitcher.role !== 'CL' && pitcher.role !== 'POS' && aBf >= 3 && lead !== null && outsNow >= (defSide.postseason ? 21 : 22) && outsNow < 24
                && lead >= (defSide.postseason ? 0 : 1) && lead <= 3
                && (defSide.postseason ? onBase : (bases[1] !== null || bases[2] !== null))) {
                for (var ci = arms.length - 1; ci > 0; ci--) {
                    var cc = arms[ci];
                    if (cc.role === 'CL' && !cc.removed && !cc.unavailable && (cc.acc.bf || 0) === 0 && armUnderCap(cc)) { forced = cc; break; }
                }
                if (forced) { reason = 'closer brought in for a four-out save (' + (lead === 0 ? 'tie game' : lead + '-run lead') + ', runners on in the 8th)'; kind = 'leverage'; }
            }
            if (!reason) return;
            // WHO. The ladder above him first (the closer only when his entry is
            // allowed), then an arm the schedule skipped, then the depth arm.
            var closerOk = closerEntryOk(defSide, outsNow, lead, true);
            var incoming = forced, j;
            if (!incoming && pitcher.role === 'POS' && lead !== null && lead <= -8) {
                var nextPos = evMakePositionPitcher(defSide);
                if (nextPos && !defSide.pitchers.some(function (p) { return p.name === nextPos.name; })) {
                    defSide.pitchers.push(nextPos);
                    defSide.posPitcherIdx = defSide.pitchers.length - 1;
                    defSide.posPitcher = nextPos;
                    incoming = nextPos;
                }
            }
            for (j = idx + 1; j < arms.length && !incoming; j++) {
                var c = arms[j];
                if (!evIsReliefArm(c) || c === defSide.depthArm || c.removed || c.unavailable || c === pitcher || (c.acc.bf || 0) > 0 || !armUnderCap(c)) continue;
                if (c.role === 'CL' && !closerOk) continue;
                incoming = c;
            }
            if (!incoming) incoming = evUnusedReliefArm(defSide, !closerOk, outsNow < 18);
            if (incoming === pitcher) incoming = null;
            if (!incoming) {
                // If the man being lifted IS the current depth arm, evDepthArm must
                // see him as gone or it hands him straight back (that is how a
                // tie game ran out of pitchers with five starters unused).
                var wasRemoved = pitcher.removed; pitcher.removed = true;
                var d = evDepthArm(defSide);
                pitcher.removed = wasRemoved;
                if (d !== pitcher && !d.removed && (d.acc.bf || 0) === 0 && armUnderCap(d)) incoming = d;
            }
            // A position player: a lopsided game, or a true last resort when the
            // man out there is being destroyed and nobody is left.
            if (!incoming && kind === 'damage' && ((lead !== null && lead <= -8) || apptRuns >= 5 || aHits >= 6)) {
                var emergency = evMakePositionPitcher(defSide);
                if (emergency && defSide.pitchers.some(function (p) { return p.name === emergency.name; })) emergency = null;
                if (emergency) {
                    defSide.pitchers.push(emergency);
                    defSide.posPitcherIdx = defSide.pitchers.length - 1;
                    defSide.posPitcher = emergency;
                    incoming = emergency;
                    reason += '; bullpen exhausted';
                }
            }
            if (!incoming) return; // nobody appropriate is left: he stays in
            var outgoing = pitcher;
            outgoing.removed = true;
            outgoing._exitReason = reason;
            var nextIdx = arms.indexOf(incoming);
            pitcher = incoming; apptRuns = 0;
            apptStartHits = pitcher.acc.h;
            pitcher._apptStartHits = apptStartHits; pitcher._apptStartRuns = pitcher.acc.r; pitcher._apptStartBf = pitcher.acc.bf;
            pitcher._entryReason = reason;
            if (pitcher._enterMargin === undefined && lead !== null) pitcher._enterMargin = lead; if (pitcher._longSet === undefined) { pitcher._longSet = true; pitcher._long = pitcher.role === 'RP' && !defSide.postseason && outsNow < LONG_RELIEF_BEFORE_OUTS; }
            // The ladder floor only moves up within the named ladder; a depth or
            // position arm does not lock the closer out of the 9th.
            var closerIdx = -1;
            for (j = arms.length - 1; j >= 0; j--) if (arms[j].role === 'CL') { closerIdx = j; break; }
            if (evIsReliefArm(pitcher) && pitcher !== defSide.depthArm && (closerIdx < 0 || nextIdx <= closerIdx)) defSide.minArmIdx = Math.max(defSide.minArmIdx || 0, nextIdx);
            else if (pitcher.role === 'POS') defSide.minArmIdx = nextIdx;
            defSide.midChanges = (defSide.midChanges || 0) + 1;
            var inheritedCount = bases.filter(function (x) { return x !== null; }).length;
            pitcher.acc.ir = (pitcher.acc.ir || 0) + inheritedCount;
            pitcher._inheritedSlots = bases.slice();
            elEmit(EL_TYPES.SUB, {
                baseStateBefore: baseSnapshot(), baseStateAfter: baseSnapshot(),
                runnerPitcher: pitcherRefs(),
                outsBefore: outs, outsAfter: outs,
                scoreBefore: elScore(), scoreAfter: elScore(),
                substitutionData: { out: outgoing.name, in: pitcher.name, role: 'P', reason: reason, inheritedRunners: inheritedCount, midInning: true },
                result: { code: 'PITCHING_CHANGE', detail: 'Pitching Change: ' + pitcher.name + ' replaces ' + outgoing.name + (inheritedCount ? ' with ' + inheritedCount + ' on base' : '') + ' (' + reason + ')' },
                runsScored: [], rbi: 0
            });
        }
        var gidp = 0, ofAssists = 0;
        // Stage 3: one pitcher injury/ejection check as the arm takes the mound.
        if (el) elMaybePitcherEvent();
        while (outs < 3) {
            evStampAppearance(pitcher); // PITCHING_TABLE_ORDER_20261031: on the mound for a pickoff/steal out too
            // Pickoff: rare live event with a runner on 1B (real MLB ~0.05/team-game).
            if (bases[0] !== null && random() < 0.0035) {
                var poBefore = baseSnapshot(), poRunner = bname(bases[0]);
                side.pickoffs = (side.pickoffs || 0) + 1; bases[0] = null; bp[0] = null; bu[0] = false; pitcher.acc.outs++; outs++;
                elEmit(EL_TYPES.PICKOFF, {
                    runnerId: poRunner, base: '1st',
                    baseStateBefore: poBefore, baseStateAfter: baseSnapshot(),
                    runnerPitcher: pitcherRefs(),
                    outsBefore: outs - 1, outsAfter: outs,
                    scoreBefore: elScore(), scoreAfter: elScore(),
                    result: { code: 'PO', detail: poRunner + ' picked off first base' },
                    runsScored: [], rbi: 0
                });
                if (outs >= 3) break;
            }
            // BALK_WP_PB_CI_20260727: real-rate mid-inning events, independent of the
            // batter's own PA outcome, same architectural pattern as the pickoff
            // check above (unconditional - affects the fast calibration track too,
            // not just the displayed/event-logged game).
            var anyOnBase = bases[0] !== null || bases[1] !== null || bases[2] !== null;
            // Wild pitch (real MLB ~0.35/team-game, essentially all of it with a
            // runner on): every occupied base advances one, in earned-run terms no
            // different from a stolen base (uses each runner's existing bu[] taint,
            // does not introduce a new one). Charged to the pitcher (his own stat).
            if (anyOnBase && random() < 0.0196) {
                evRuns = [];
                var wpBefore = baseSnapshot();
                if (bases[2] !== null) { score(bases[2], !bu[2], bp[2]); bases[2] = null; bp[2] = null; bu[2] = false; }
                if (bases[1] !== null) { bases[2] = bases[1]; bp[2] = bp[1]; bu[2] = bu[1]; bases[1] = null; bp[1] = null; bu[1] = false; }
                if (bases[0] !== null) { bases[1] = bases[0]; bp[1] = bp[0]; bu[1] = bu[0]; bases[0] = null; bp[0] = null; bu[0] = false; }
                pitcher.acc.wp = (pitcher.acc.wp || 0) + 1; defSide.wp = (defSide.wp || 0) + 1;
                // WALKOFF_NONPA_EVENTS_20260727: a wild pitch/passed ball/balk can
                // itself be the game-ending play (a runner scores the winning run on
                // one) - same `runs > endLead` condition the PA path and the half-
                // inning loop's own termination check already use, so narration and
                // the actual end-of-game rule can never disagree here either.
                var wpWalkOff = evRuns.length > 0 && endLead !== undefined && endLead !== null && runs > endLead;
                elEmit(EL_TYPES.WILD_PITCH, {
                    baseStateBefore: wpBefore, baseStateAfter: baseSnapshot(),
                    runnerPitcher: pitcherRefs(), outsBefore: outs, outsAfter: outs,
                    scoreBefore: elScore(-Math.max(0, evRuns.length)), scoreAfter: elScore(),
                    result: { code: 'WP', detail: pitcher.name + ' uncorks a wild pitch' + (wpWalkOff ? '. Walk-off! Game over' : '') },
                    runsScored: evRuns.slice(), rbi: 0
                });
                evRuns = [];
                if (wpWalkOff) break;
                maybeChange();
            }
            // Passed ball (real MLB ~0.10/team-game): same baserunning mechanics as a
            // wild pitch, but it is the CATCHER's miscue, not the pitcher's - charged
            // to the fielding team, never to the pitcher's own line.
            else if (anyOnBase && random() < 0.006) {
                evRuns = [];
                var pbBefore = baseSnapshot();
                if (bases[2] !== null) { score(bases[2], !bu[2], bp[2]); bases[2] = null; bp[2] = null; bu[2] = false; }
                if (bases[1] !== null) { bases[2] = bases[1]; bp[2] = bp[1]; bu[2] = bu[1]; bases[1] = null; bp[1] = null; bu[1] = false; }
                if (bases[0] !== null) { bases[1] = bases[0]; bp[1] = bp[0]; bu[1] = bu[0]; bases[0] = null; bp[0] = null; bu[0] = false; }
                defSide.pb = (defSide.pb || 0) + 1;
                var pbWalkOff = evRuns.length > 0 && endLead !== undefined && endLead !== null && runs > endLead;
                elEmit(EL_TYPES.PASSED_BALL, {
                    baseStateBefore: pbBefore, baseStateAfter: baseSnapshot(),
                    runnerPitcher: pitcherRefs(), outsBefore: outs, outsAfter: outs,
                    scoreBefore: elScore(-Math.max(0, evRuns.length)), scoreAfter: elScore(),
                    result: { code: 'PB', detail: 'Passed ball' + (pbWalkOff ? '. Walk-off! Game over' : '') },
                    runsScored: evRuns.slice(), rbi: 0
                });
                evRuns = [];
                if (pbWalkOff) break;
                maybeChange();
            }
            // Balk (real MLB ~0.03/team-game, rare): every runner advances one base,
            // same mechanics again, charged to the pitcher as his own violation.
            else if (anyOnBase && random() < 0.0018) {
                evRuns = [];
                var bkBefore = baseSnapshot();
                if (bases[2] !== null) { score(bases[2], !bu[2], bp[2]); bases[2] = null; bp[2] = null; bu[2] = false; }
                if (bases[1] !== null) { bases[2] = bases[1]; bp[2] = bp[1]; bu[2] = bu[1]; bases[1] = null; bp[1] = null; bu[1] = false; }
                if (bases[0] !== null) { bases[1] = bases[0]; bp[1] = bp[0]; bu[1] = bu[0]; bases[0] = null; bp[0] = null; bu[0] = false; }
                pitcher.acc.bk = (pitcher.acc.bk || 0) + 1; defSide.bk = (defSide.bk || 0) + 1;
                var bkWalkOff = evRuns.length > 0 && endLead !== undefined && endLead !== null && runs > endLead;
                elEmit(EL_TYPES.BALK, {
                    baseStateBefore: bkBefore, baseStateAfter: baseSnapshot(),
                    runnerPitcher: pitcherRefs(), outsBefore: outs, outsAfter: outs,
                    scoreBefore: elScore(-Math.max(0, evRuns.length)), scoreAfter: elScore(),
                    result: { code: 'BK', detail: pitcher.name + ' balks' + (bkWalkOff ? '. Walk-off! Game over' : '') },
                    runsScored: evRuns.slice(), rbi: 0
                });
                evRuns = [];
                if (bkWalkOff) break;
                maybeChange();
            }
            if (brOf() && outs < 2 + (random() < 0.3 ? 1 : 0) && bases[1] !== null && bases[2] === null) {
                var r3 = lineup[bases[1]];
                if (random() < BR_K.st3 * 1.2 * (r3.stealRate != null ? r3.stealRate / 0.10 : 1)) {
                    var s3Slot = bases[1], s3Name = bname(bases[1]), s3Before = baseSnapshot(), s3Outs = outs;
                    if (random() < clamp((r3.stealSuccess != null ? r3.stealSuccess : 0.78) + 0.04, 0, 0.97)) { r3.acc.sb++; side.sb++; logEvent({ type: 'SB', runner: s3Name, pitcher: pitcher.name, base: '3rd' }); bases[2] = bases[1]; bp[2] = bp[1]; bu[2] = bu[1]; }
                    else { r3.acc.cs++; side.cs++; logEvent({ type: 'CS', runner: s3Name, pitcher: pitcher.name, base: '3rd' }); pitcher.acc.outs++; outs++; }
                    bases[1] = null; bp[1] = null; bu[1] = false;
                    elEmit(EL_TYPES.STEAL, {
                        runnerId: s3Name, runnerSlot: s3Slot, base: '3rd', safe: outs === s3Outs,
                        baseStateBefore: s3Before, baseStateAfter: baseSnapshot(), runnerPitcher: pitcherRefs(),
                        outsBefore: s3Outs, outsAfter: outs, scoreBefore: elScore(), scoreAfter: elScore(),
                        result: { code: outs === s3Outs ? 'SB' : 'CS', detail: s3Name + (outs === s3Outs ? ' steals third base' : ' caught stealing third base') },
                        runsScored: [], rbi: 0
                    });
                    if (outs >= 3) break;
                }
            }
            // Steal attempt with a runner on 1B and 2B open (live event, not post-hoc).
            // Per-runner rate/success (real SB profile) when available, else team default.
            var runner0 = lineup[bases[0]];
            var rSteal = runner0 && runner0.stealRate != null ? runner0.stealRate : side.stealRate;
            var rSucc = runner0 && runner0.stealSuccess != null ? runner0.stealSuccess : side.stealSuccess;
            if (bases[0] !== null && bases[1] === null && random() < (brOf() ? rSteal * BR_K.st2 : rSteal)) {
                var stealerSlot = bases[0];
                var stealerName = bname(bases[0]);
                var stBefore = baseSnapshot(), stOuts = outs;
                if (random() < rSucc) { lineup[bases[0]].acc.sb++; side.sb++; logEvent({ type: 'SB', runner: stealerName, pitcher: pitcher.name, base: '2nd' }); bases[1] = bases[0]; bp[1] = bp[0]; bu[1] = bu[0]; bases[0] = null; bp[0] = null; bu[0] = false; }
                else { lineup[bases[0]].acc.cs++; side.cs++; logEvent({ type: 'CS', runner: stealerName, pitcher: pitcher.name, base: '2nd' }); bases[0] = null; bp[0] = null; pitcher.acc.outs++; outs++; }
                elEmit(EL_TYPES.STEAL, {
                    runnerId: stealerName, runnerSlot: stealerSlot, base: '2nd', safe: outs === stOuts,
                    baseStateBefore: stBefore, baseStateAfter: baseSnapshot(),
                    runnerPitcher: pitcherRefs(),
                    outsBefore: stOuts, outsAfter: outs,
                    scoreBefore: elScore(), scoreAfter: elScore(),
                    result: {
                        code: outs === stOuts ? 'SB' : 'CS',
                        detail: stealerName + (outs === stOuts ? ' steals second base' : ' caught stealing second base')
                    },
                    runsScored: [], rbi: 0
                });
                if (outs >= 3) break;
            }
            var bi = side.idx % 9, b = lineup[bi];
            // BATTER_ON_BASE_GUARD_20260727: in a very long, low-out half-inning the
            // batting order can wrap back to a runner who never scored or was put
            // out. He cannot simultaneously be a baserunner and the batter walking
            // to the plate, so he vacates the base with no run/out credited (not a
            // play - this prevents the same slot from being scored twice off one
            // swing, once as "the runner" and once as "the batter").
            for (var __vb = 0; __vb < 3; __vb++) { if (bases[__vb] === bi) { bases[__vb] = null; bp[__vb] = null; bu[__vb] = false; } }
            // Stage 3 strategic pinch hitter: late innings, a clearly weak bat due up,
            // bench available. Displayed game only (el present) so calibration is
            // untouched. Emits a SUB and the pinch hitter takes the at-bat.
            // Flag off: the shipped rule, unchanged, INCLUDING its random draw.
            // Skipping the block entirely removed a draw the production engine
            // makes, which shifted every later draw in the game -- the equivalence
            // check caught it as 0 of 37 fixtures matching with the layer off.
            if (el && !workloadV2() && log.inning >= 7 && side.bench && side.bench.length
                && b && b.realOps != null && b.realOps < 0.660 && random() < 0.06) {
                var phOld = elSwapSlot(bi, 'PH', 'strategic move');
                if (phOld) b = lineup[bi];
            }
            if (el && workloadV2() && side.bench && side.bench.length && b) {
                /**
                 * REAL_SUBSTITUTION_RATE_20260827 -- a manager who actually uses
                 * his bench.
                 *
                 * Measured on 4,860 real team-games of 2025: a club sends 10.26
                 * batters to the plate, of whom 1.06 are substitutes, and those
                 * substitutes take 1.42 plate appearances between them. The engine
                 * sent exactly 9, every game, standard deviation zero -- the
                 * pinch-hit rule existed but demanded a seventh inning, a batter
                 * under a .660 OPS and a 6% roll, and with real rosters installed
                 * almost no starter is under .660, so it effectively never fired.
                 *
                 * That single missing behaviour is also what inflated plate
                 * appearances for every batting slot: with nobody ever replaced,
                 * the man who started a slot took every trip through it.
                 *
                 * Three real reasons a manager goes to the bench, in the order he
                 * thinks of them. The thresholds are set so the SIMULATED
                 * substitute count lands on the measured 1.06, rather than chosen
                 * to taste.
                 *
                 * Displayed game only -- this whole branch is behind `el`, the
                 * event-log sink the win-probability Monte Carlo does not pass. So
                 * it changes the box score a visitor reads and cannot touch the
                 * probability the page reports.
                 */
                var phDone = false;
                var benchBest = side.bench[0] ? side.bench[0].realOps : null;
                // 1. The weak bat, late. Widened from .660 to .700: the old bar was
                //    below where real pinch hitting actually happens.
                if (log.inning >= 7 && b.realOps != null && b.realOps < 0.720 && random() < 0.25 * (brOf() ? BR_K.ph : 1)) {
                    phDone = !!elSwapSlot(bi, 'PH', 'pinch hitter for a weak bat');
                }
                // 2. The platoon move: a left-handed bat off the bench against a
                //    right-handed arm late, or the reverse. Real and extremely
                //    common, and the engine already knows both hands.
                if (!phDone && log.inning >= 7 && pitcher && pitcher.hand
                    && b.batSide && b.batSide === pitcher.hand && b.batSide !== 'S'
                    && random() < 0.13 * (brOf() ? BR_K.ph : 1)) {
                    phDone = !!elSwapSlot(bi, 'PH', 'platoon pinch hitter');
                }
                // 3. Anyone, very late, in a game already decided -- the bench gets
                //    an inning of work. Small, and it is why real substitute counts
                //    have a tail rather than a hard ceiling.
                if (!phDone && log.inning >= 8 && Math.abs((endLead == null ? 0 : endLead)) >= 5
                    && random() < 0.09 * (brOf() ? BR_K.ph : 1)) {
                    phDone = !!elSwapSlot(bi, 'PH', 'bench work in a decided game');
                }
                if (phDone) b = lineup[bi];
                if (benchBest === null) { /* no-op: keeps the reference used above */ }
            }
            // CATCHERS_INTERFERENCE_20260727: rare (real MLB ~0.02/team-game), does not
            // need a runner on base - the batter's swing is interfered with by the
            // catcher's mitt. Batter awarded first base (like a walk, but not scored
            // as one), existing runners forced up only if the force applies. Entirely
            // the catcher's fault - never charged to the pitcher's own line.
            if (random() < 0.00053) {
                evRuns = [];
                var ciBefore = baseSnapshot(), ciName = bname(bi);
                // CI_BATTERS_FACED_20260827: the batter is charged a plate
                // appearance here, and the pitcher was never charged the batter he
                // faced. Official scoring charges both. The rate is about one every
                // fifty team-games, which is why it surfaced as a sporadic
                // off-by-one between team plate appearances and pitcher batters
                // faced rather than as anything obviously wrong.
                // Gated with the rest of the candidate: correcting it changes the
                // box score, and the release gate requires the flag-off path to
                // stay byte-identical to what is live. Verified: ungated it broke
                // equivalence on exactly the one fixture where an interference
                // call occurs.
                b.acc.pa++;
                if (workloadV2()) { pitcher.acc.bf++; evStampAppearance(pitcher); }
                b.acc.ci = (b.acc.ci || 0) + 1; defSide.ci = (defSide.ci || 0) + 1;
                if (bases[0] !== null) { if (bases[1] !== null) { if (bases[2] !== null) { score(bases[2], !bu[2], bp[2]); bases[2] = null; bp[2] = null; bu[2] = false; } bases[2] = bases[1]; bp[2] = bp[1]; bu[2] = bu[1]; } bases[1] = bases[0]; bp[1] = bp[0]; bu[1] = bu[0]; }
                bases[0] = bi; bp[0] = pitcher; bu[0] = false; side.idx++;
                var ciWalkOff = evRuns.length > 0 && endLead !== undefined && endLead !== null && runs > endLead;
                elEmit(EL_TYPES.INTERFERENCE, {
                    batterId: ciName, batterSlot: bi,
                    baseStateBefore: ciBefore, baseStateAfter: baseSnapshot(),
                    runnerPitcher: pitcherRefs(),
                    outsBefore: outs, outsAfter: outs,
                    scoreBefore: elScore(-evRuns.length), scoreAfter: elScore(),
                    result: { code: 'CI', detail: ciName + ' reaches on catcher\'s interference' + (ciWalkOff ? '. Walk-off! Game over' : '') },
                    runsScored: evRuns.slice(), rbi: 0
                });
                evRuns = [];
                if (ciWalkOff) break;
                continue;
            }
            // INTENTIONAL_WALK_20260629: first base open, a runner in scoring position,
            // two outs, an elite bat up and a clearly weaker on-deck hitter -> the manager
            // puts him on (real MLB ~0.2 IBB/team-game). Needs real OPS, so synthetic teams
            // and the offline calibration harness never trigger it (calibration-neutral).
            if (bases[0] === null && (bases[1] !== null || bases[2] !== null) && outs >= 1 && b.realOps != null && b.realOps >= 0.830) {
                var onDeck = lineup[(side.idx + 1) % 9];
                // GAME_REALISM_20261030: 0.85 / 0.30 gave 0.30 IBB a team-game against
                // a real 0.117 (700 real 2025-26 games); 0.34 / 0.12 measured 0.12.
                var ibbProb = (outs === 2 ? 0.34 : 0.12) * (brOf() ? BR_K.ibb : 1);
                if (onDeck && (onDeck.realOps == null || onDeck.realOps < b.realOps - 0.070) && random() < ibbProb) {
                    var ibbBefore = baseSnapshot(), ibbName = bname(bi);
                    b.acc.pa++; b.acc.bb++; b.acc.ibb = (b.acc.ibb || 0) + 1; pitcher.acc.bb++; pitcher.acc.bf++; evStampAppearance(pitcher);
                    pitcher.acc.ibb = (pitcher.acc.ibb || 0) + 1;
                    // Automatic intentional walk (2017 rule): no pitches are thrown,
                    // so none are added to the pitch log or the pitch count.
                    bases[0] = bi; bp[0] = pitcher; bu[0] = false; side.ibb = (side.ibb || 0) + 1; side.idx++;
                    elEmit(EL_TYPES.PA, {
                        batterId: ibbName, batterSlot: bi,
                        baseStateBefore: ibbBefore, baseStateAfter: baseSnapshot(),
                        runnerPitcher: pitcherRefs(),
                        outsBefore: outs, outsAfter: outs,
                        scoreBefore: elScore(), scoreAfter: elScore(),
                        result: { code: 'IBB', detail: ibbName + ' intentionally walked' },
                        pitches: [], runsScored: [], rbi: 0
                    });
                    if (outs < 3) maybeChange();
                    continue;
                }
            }
            var timesThrough = Math.floor(pitcher.acc.bf / 9) + 1;
            if (nrOf() && pitcher.role !== 'SP') timesThrough = Math.max(2, timesThrough); // a reliever's own rates are first time through rates
            // PLATOON_VS_RELIEVER_20260623: face the batter with the split that matches
            // the ACTIVE pitcher's hand (starter or reliever). baseVecVsL/R default to
            // baseVec when no real split exists, and pitcher.hand is null for synthetic
            // teams, so this is a no-op everywhere except real rosters with split data.
            var batVec = pitcher.hand === 'L' ? (b.baseVecVsL || b.baseVec)
                       : pitcher.hand === 'R' ? (b.baseVecVsR || b.baseVec)
                       : b.baseVec;
            // Stage 3: an injured-but-still-playing batter hits with reduced power.
            // injuryPenalty is 0 outside the displayed game, so this is a no-op for
            // the calibration path.
            if (b.injuryPenalty) batVec = elApplyInjuryVector(batVec, b.injuryPenalty);
            // MOP_UP_EFFECTIVENESS_20260727: folds into the SAME anchor-scaling
            // mechanism already used for run-environment calibration (evScale),
            // rather than a new adjustment path - a mop-up appearance just runs
            // with a higher effective anchor for its half-inning.
            var mopUpFactor = pitcher._mopUp ? MOP_UP_FACTOR : 1;
            // NO_HITTER_CALIBRATION_20260727: same anchor-scaling mechanism, the
            // suppressive counterpart to MOP_UP_FACTOR - a starter on a detected
            // "dealing" day (see evSimGame) pitches with a lower effective anchor
            // for his own outing only (never touches relievers or the opponent).
            var dealingFactor = pitcher._dealing ? 0.42 : 1;
            // MEASURED_PARK_FACTORS_20260827: a left-handed batter gets the park's
            // left-handed home-run factor. A switch hitter and anyone whose side is
            // unknown gets the park's overall factor, because guessing a side would
            // be inventing the very thing this is supposed to measure.
            var paParkHr = side.parkHr;
            if (side.parkHrByHand && (b.batSide === 'L' || b.batSide === 'R')) {
                paParkHr = side.parkHrByHand[b.batSide];
            }
            var v = evScale(evApplyTto(evApplyWeatherBb(evApplyParkHr(evCombine(batVec, pitcher.vec), paParkHr), side.simWeatherBb), nrTto(pitcher, timesThrough)), side.anchorFactor * mopUpFactor * dealingFactor);
            if (brOf()) {
                var stI = bases[1] !== null || (bases[2] !== null && bases[0] === null) ? 2 : bases[0] !== null ? 1 : 0, sv = { out: 1 };
                ['bb', 'so', 'hr', 'b3', 'b2', 'b1'].forEach(function (q) { sv[q] = v[q] * BR_K.state[q][stI]; sv.out -= sv[q]; });
                sv.out = Math.max(0.02, sv.out); v = evNormalize(sv);
            }
            var ev = evSample(v, random), acc = b.acc; acc.pa++; pitcher.acc.bf++; evStampAppearance(pitcher);
            // Event-sourced situational accounting (no post-hoc estimates):
            var paBefore = baseSnapshot(), paName = bname(bi), paRunnerPitchers = pitcherRefs();
            var paIsHbp = false, paErrorReach = false, paSf = false, paSac = false, paGidp = false, paOfAssist = false, paOfAssistBase = null, paAdvErr = false, paAirDp = null, paKind = null, BR = brOf(); forceAt = null;
            // WALKOFF_NO_EXTRA_OUT_20261031: the game is over the moment the winning
            // run scores (Rule 5.08), so a runner or batter cut down later on the same
            // play is not an out. The draws are still taken so the random stream is
            // unchanged; only the out is not recorded.
            var walkOffNow = function () { return endLead !== undefined && endLead !== null && runs > endLead; };
            evRuns = [];
            var preOuts = outs;
            var rispAtBat = bases[1] !== null || bases[2] !== null;
            var paTookThrow = false;
            var runnersOnBefore = (bases[0] !== null ? 1 : 0) + (bases[1] !== null ? 1 : 0) + (bases[2] !== null ? 1 : 0);
            var abBefore = acc.ab, hBefore = acc.h;
            var rbi = 0;
            if (ev === 'bb') {
                // A share of free passes are hit-by-pitch: same base state, but tracked
                // and displayed as HBP instead of a walk (calibration-neutral).
                if (random() < EV_HBP_SHARE) { paIsHbp = true; acc.hbp = (acc.hbp || 0) + 1; side.hbp = (side.hbp || 0) + 1; pitcher.acc.hbp = (pitcher.acc.hbp || 0) + 1; logEvent({ type: 'HBP', batter: bname(bi), pitcher: pitcher.name }); }
                else { acc.bb++; pitcher.acc.bb++; }
                if (bases[0] !== null) { if (bases[1] !== null) { if (bases[2] !== null) { if (score(bases[2], !bu[2], bp[2]) !== false) rbi++; } bases[2] = bases[1]; bp[2] = bp[1]; bu[2] = bu[1]; } bases[1] = bases[0]; bp[1] = bp[0]; bu[1] = bu[0]; }
                bases[0] = bi; bp[0] = pitcher; bu[0] = false;
            } else if (ev === 'so') { acc.ab++; acc.so++; pitcher.acc.so++; pitcher.acc.outs++; outs++;
            } else if (ev === 'hr') {
                hrPlay = true;
                acc.ab++; acc.h++; acc.hr++; pitcher.acc.h++; pitcher.acc.hr++;
                for (var k = 2; k >= 0; k--) { if (bases[k] !== null) { if (score(bases[k], !bu[k], bp[k]) !== false) rbi++; bases[k] = null; bp[k] = null; bu[k] = false; } }
                if (score(bi, true, pitcher) !== false) rbi++;
                hrPlay = false;
            } else if (ev === 'b3') {
                acc.ab++; acc.h++; acc.b3++; pitcher.acc.h++;
                for (var k2 = 2; k2 >= 0; k2--) { if (bases[k2] !== null) { if (score(bases[k2], !bu[k2], bp[k2]) !== false) rbi++; bases[k2] = null; bp[k2] = null; bu[k2] = false; } }
                bases[2] = bi; bp[2] = pitcher; bu[2] = false;
            } else if (ev === 'b2') {
                acc.ab++; acc.h++; acc.b2++; pitcher.acc.h++;
                if (bases[2] !== null) { if (score(bases[2], !bu[2], bp[2]) !== false) rbi++; bases[2] = null; bp[2] = null; bu[2] = false; }
                if (bases[1] !== null) { if (score(bases[1], !bu[1], bp[1]) !== false) rbi++; bases[1] = null; bp[1] = null; bu[1] = false; }
                if (BR && bases[0] !== null) {
                    var d1 = clamp(BR.d1[outs] * (lineup[bases[0]].speed || 1) * (defSide.armFactor || 1), 0.1, 0.9), d1u = random();
                    if (d1u < d1) { if (score(bases[0], !bu[0], bp[0]) !== false) rbi++; }
                    else if (d1u < d1 + BR.d1o[outs] / (defSide.armFactor || 1) && !walkOffNow()) { ofAssists++; paOfAssist = true; paOfAssistBase = 'home'; pitcher.acc.outs++; outs++; }
                    else { bases[2] = bases[0]; bp[2] = bp[0]; bu[2] = bu[0]; }
                    bases[0] = null; bp[0] = null; bu[0] = false;
                }
                if (bases[0] !== null) { if (random() < clamp((outs === 2 ? 0.62 : 0.36) * (lineup[bases[0]].speed || 1) * (defSide.armFactor || 1), 0.18, 0.82)) { if (score(bases[0], !bu[0], bp[0]) !== false) rbi++; } else { bases[2] = bases[0]; bp[2] = bp[0]; bu[2] = bu[0]; } bases[0] = null; bp[0] = null; bu[0] = false; }
                bases[1] = bi; bp[1] = pitcher; bu[1] = false;
            } else if (ev === 'b1') {
                acc.ab++; acc.h++; acc.b1 = (acc.b1 || 0) + 1; pitcher.acc.h++;
                if (bases[2] !== null) { if (score(bases[2], !bu[2], bp[2]) !== false) rbi++; bases[2] = null; bp[2] = null; bu[2] = false; }
                if (bases[1] !== null) {
                    var sp2 = lineup[bases[1]].speed || 1;
                    // DEFENSE_REALISM_20260727: defSide.armFactor (>1 weak D, <1
                    // strong D) scales the send probability directly and the kill
                    // window inversely, so a good outfield arm both holds runners
                    // more AND throws out more of the ones who still go.
                    var scoreT = BR ? clamp(BR.s2[preOuts] * sp2 * (defSide.armFactor || 1), 0.2, 0.95) : clamp((outs === 2 ? 0.86 : 0.56) * sp2 * (defSide.armFactor || 1), 0.42, 0.95), outT = scoreT + (BR ? BR.s2o[preOuts] : 0.04) / (defSide.armFactor || 1);
                    var send = random();
                    if (send < scoreT) { if (score(bases[1], !bu[1], bp[1]) !== false) rbi++; bases[1] = null; bp[1] = null; bu[1] = false; if (workloadV2() && random() < (BR ? BR.bat2 : 0.22)) paTookThrow = true; }
                    else if (send < outT && !(workloadV2() && walkOffNow())) { ofAssists++; paOfAssist = true; paOfAssistBase = 'home'; pitcher.acc.outs++; outs++; bases[1] = null; bp[1] = null; bu[1] = false; } // thrown out at home (outfield assist)
                    else { bases[2] = bases[1]; bp[2] = bp[1]; bu[2] = bu[1]; bases[1] = null; bp[1] = null; bu[1] = false; }
                }
                if (bases[0] !== null) { if (random() < (BR ? clamp((BR.s1[preOuts] + BR.s1o[preOuts]) * (lineup[bases[0]].speed || 1) * (defSide.armFactor || 1), 0.1, 0.7) : clamp(0.28 * (lineup[bases[0]].speed || 1) * (defSide.armFactor || 1), 0.12, 0.5)) && bases[2] === null) { if (workloadV2() && outs < 3 && random() < (BR ? BR.s1o[preOuts] / (BR.s1[preOuts] + BR.s1o[preOuts]) : OOB_FIRST_TO_THIRD) && !walkOffNow()) { ofAssists++; paOfAssist = true; paOfAssistBase = 'third'; pitcher.acc.outs++; outs++; } else { bases[2] = bases[0]; bp[2] = bp[0]; bu[2] = bu[0]; } } else { bases[1] = bases[0]; bp[1] = bp[0]; bu[1] = bu[0]; } bases[0] = null; bp[0] = null; bu[0] = false; }
                if (workloadV2() && outs < 3 && random() < (BR ? BR.stretch : OOB_STRETCH) && !walkOffNow()) { ofAssists++; paOfAssist = true; paOfAssistBase = 'second'; pitcher.acc.outs++; outs++; } else if (paTookThrow && bases[1] === null) { bases[1] = bi; bp[1] = pitcher; bu[1] = false; } else { bases[0] = bi; bp[0] = pitcher; bu[0] = false; }
            } else { // out in play, with a small chance of a reach-on-error (unearned)
                // ERROR_ATTRIBUTION_FIX_20260725: an error is a FIELDING mistake, so it
                // must roll off the team in the field (defSide), not the team at bat
                // (side) - the prior code had a bad defense boost ITS OWN offense with
                // extra reach-on-errors while it batted, instead of leaking runs to the
                // opponent while it fields. defSide.errRate carries that same team's own
                // runPrevention-based rate; only which object reads it was wrong.
                // ERROR_GAME_CAP_20260725: real MLB team-game error counts essentially
                // never exceed a handful (2025 mean 0.504/team-game; 5-6 in one game is a
                // multi-decade rarity) - cap the roll so a long or chaotic (extra-innings)
                // game cannot compound errors past a realistic ceiling.
                var errCap = (defSide.gameErrors || 0) < ERROR_GAME_CAP;
                // BATTED_BALL_20260827. Ground or air, decided from the batter's and
                // the pitcher's own measured shares combined by odds ratio. `null`
                // means no table was supplied and every rate below falls back to the
                // flat constant it used before, exactly.
                //
                // The three conditional rates are each the old flat rate divided by
                // the league share of the batted-ball type they now require, so a
                // league-average batter facing a league-average pitcher produces the
                // same marginal error, sacrifice-fly and double-play rates as before.
                // Only real deviation moves anything.
                var bbT = bbTable();
                var isGround = null;
                if (bbT && side.bbRandom) {
                    var lg = clamp(Number(bbT.batters && bbT.batters.league) || 0.48, 0.2, 0.8);
                    var bGb = b.gbShare != null ? b.gbShare : lg;
                    var pGb = pitcher.gbShare != null ? pitcher.gbShare : lg;
                    isGround = side.bbRandom() < bbGroundProb(bGb, pGb, lg);
                    if (isGround) pitcher.acc.gb++; else pitcher.acc.fb++;
                    // The league shares the conditional rates are normalised against.
                    var errG = defSide.errRate * (BB_ERROR_GROUND_SHARE / lg);
                    var errA = defSide.errRate * ((1 - BB_ERROR_GROUND_SHARE) / (1 - lg));
                    // SAC_FLY_RATE_20260827: the 0.25 was set when this fired on
                    // EVERY batted-ball out. Dividing by the air share preserved
                    // that rate exactly -- and the rate itself was already wrong.
                    // Real teams record 0.252 sacrifice flies a team-game; the
                    // engine recorded 0.122. Roughly half of real fly-ball outs
                    // with a runner on third and fewer than two out are deep
                    // enough to score him, which is the quantity this now is.
                    // GAME_REALISM_20261030: 0.50 measured 0.18 SF a team-game against a
                    // real 0.279 on 700 real 2025-26 games; 0.66 measured 0.25.
                    var sfAir = 0.66;
                    var dpGround = 0.21 / lg;
                }
                var errRateNow = isGround === null ? defSide.errRate : (isGround ? errG : errA);
                var sfRateNow = isGround === null ? 0.25 : (isGround ? 0 : sfAir);
                var dpRateNow = isGround === null ? 0.21 : (isGround ? dpGround : 0);
                if (isGround === null) BR = null;
                if (BR) paKind = isGround ? 'GB' : 'AIR';
                if (BR && errCap && random() < errRateNow * BR.roe) {
                    errors++; defSide.gameErrors = (defSide.gameErrors || 0) + 1; paErrorReach = true; acc.ab++;
                    var hold3 = false, e2 = random(), e1 = random(), q2 = null, q1 = null;
                    var at = function (k) { var o = { s: bases[k], q: bp[k], u: bu[k] }; bases[k] = null; bp[k] = null; bu[k] = false; return o; };
                    var put = function (k, o) { bases[k] = o.s; bp[k] = o.q; bu[k] = o.u; };
                    if (bases[2] !== null) { if (brMask() === 7 || random() < BR.roe3) { var o3 = at(2); score(o3.s, false, o3.q, false); } else hold3 = true; }
                    if (bases[1] !== null && !hold3) {
                        if (bases[0] === null && e2 < BR.roe2[0]) { /* stays at second */ }
                        else { q2 = at(1); if (e2 < BR.roe2[0] + BR.roe2[1]) put(2, q2); else score(q2.s, false, q2.q, false); }
                    }
                    if (bases[0] !== null) { q1 = at(0); if (e1 < BR.roe1 || bases[2] !== null) put(1, q1); else put(2, q1); }
                    put(bases[1] === null && random() < BR.roeBat * 1.5 ? 1 : 0, { s: bi, q: pitcher, u: true });
                }
                else if (!BR && errCap && random() < errRateNow) {
                    errors++; defSide.gameErrors = (defSide.gameErrors || 0) + 1; paErrorReach = true; // batter reaches as if a single but no hit, runs charged unearned
                    // A run that scores on an error is NOT an RBI (official scoring).
                    if (bases[2] !== null) { score(bases[2], false, bp[2], false); bases[2] = null; bp[2] = null; bu[2] = false; }
                    if (bases[1] !== null) { bases[2] = bases[1]; bp[2] = bp[1]; bu[2] = bu[1]; bases[1] = null; bp[1] = null; bu[1] = false; }
                    if (bases[0] !== null) { bases[1] = bases[0]; bp[1] = bp[0]; bu[1] = bu[0]; }
                    bases[0] = bi; bp[0] = pitcher; bu[0] = true; acc.ab++;
                } else {
                    acc.ab++; pitcher.acc.outs++;
                    var brK = BR ? preOuts + '' + brMask() : '', brM = BR ? brMask() : 0;
                    if (BR) { sfRateNow = isGround ? 0 : BR.sf[Math.min(preOuts, 1)]; dpRateNow = isGround ? BR.gdp[brM] || 0 : 0; }
                    if (BR && !isGround && outs < 2 && brM && random() < BR.adp[brM] * (defSide.dpFactor || 1)) {
                        // caught in the air, a runner is doubled off
                        var w = [bases[0] !== null ? 329 : 0, bases[1] !== null ? 90 : 0, bases[2] !== null ? 23 : 0], wu = random() * (w[0] + w[1] + w[2]), wk = wu < w[0] ? 0 : wu < w[0] + w[1] ? 1 : 2;
                        paAirDp = ['first', 'second', 'third'][wk]; gidp++; outs += 2; pitcher.acc.outs++; bases[wk] = null; bp[wk] = null; bu[wk] = false;
                    }
                    else
                    // A sacrifice fly needs a ball in the air. See BATTED_BALL_20260827.
                    if (outs < 2 && bases[2] !== null && random() < sfRateNow) {
                        // Sac fly: run scores, batter is NOT charged an at-bat (official scoring).
                        acc.ab--; acc.sf = (acc.sf || 0) + 1; side.sf = (side.sf || 0) + 1; paSf = true; if (BR) paKind = 'FB';
                        if (BR) rbi += brMove('sf', brK, -1, true); else { if (score(bases[2], !bu[2], bp[2]) !== false) rbi++; bases[2] = null; bp[2] = null; bu[2] = false; } outs++;
                        logEvent({ type: 'SF', batter: bname(bi), pitcher: pitcher.name, rbi: 1 });
                    }
                    else if (outs < 2 && bases[2] === null && (bases[1] !== null || bases[0] !== null) && (b.realOps == null || b.realOps < 0.680) && random() < 0.065) {
                        // SAC_BUNT_20260703: weak hitter, <2 outs, a runner to advance and
                        // third base open -> lay one down. Batter out (no AB, official
                        // scoring), the lead runner(s) move up one base, no run scores, so
                        // the run environment is essentially unchanged (calibration-safe).
                        acc.ab--; acc.sac = (acc.sac || 0) + 1; side.sacBunts = (side.sacBunts || 0) + 1; paSac = true; if (BR) paKind = 'GB';
                        if (bases[1] !== null) { bases[2] = bases[1]; bp[2] = bp[1]; bu[2] = bu[1]; bases[1] = null; bp[1] = null; bu[1] = false; }
                        if (bases[0] !== null) { bases[1] = bases[0]; bp[1] = bp[0]; bu[1] = bu[0]; bases[0] = null; bp[0] = null; bu[0] = false; }
                        outs++;
                        logEvent({ type: 'SAC', batter: bname(bi), pitcher: pitcher.name });
                    }
                    // A double play needs a ball on the ground. See BATTED_BALL_20260827.
                    else if (outs < 2 && bases[0] !== null && random() < dpRateNow * (defSide.dpFactor || 1)) {
                        // GIDP rate calibrated June 4 2026: 0.11 produced 0.38/team
                        // vs real 0.72; 0.21 lands on the real rate. DEFENSE_REALISM_
                        // 20260727: defSide.dpFactor (>1 strong D, <1 weak D) scales
                        // that base rate - a good middle infield actually turns more
                        // double plays, not the same flat rate regardless of fielder.
                        acc.gidp = (acc.gidp || 0) + 1; side.gidp = (side.gidp || 0) + 1; gidp++; paGidp = true;
                        outs += 2; pitcher.acc.outs++; bases[0] = null; bp[0] = null; bu[0] = false;
                        if (BR && outs < 3) brMove('dp', brK, -1, false);
                    }
                    else if (BR) {
                        outs++;
                        var brWas = bases.join();
                        if (outs < 3 && brM) rbi += brMove(isGround ? 'go' : 'ao', brK, isGround ? bi : -1, true);
                        if (!isGround && bases.join() !== brWas) paKind = 'FB';
                    }
                    else {
                        outs++;
                        // PRODUCTIVE_OUT_20260827 -- the runner who moves up on a
                        // ground ball.
                        //
                        // On an ordinary out this engine left every runner exactly
                        // where he was. Real baseball does not: a ground ball to the
                        // right side with fewer than two out moves a runner from
                        // second to third routinely, and it is the single most
                        // common way a runner reaches third base without a hit.
                        //
                        // Its absence was measurable. The engine produced 0.58
                        // situations a team-game with a runner on third and fewer
                        // than two out, against a real figure near 0.95 implied by
                        // the sacrifice-fly rate, and so recorded 0.145 sacrifice
                        // flies a team-game against a real 0.252. Raising the
                        // sacrifice-fly conversion could not fix that: it would have
                        // needed 81% of qualifying fly balls to score the runner,
                        // where reality is about half. The shortfall was never in
                        // the conversion, it was in the opportunities.
                        //
                        // Only on ground balls, only with fewer than two out, and
                        // never onto an occupied base. No run scores here and no
                        // extra out is recorded, so the run environment moves only
                        // through the runners this puts in scoring position -- which
                        // is exactly the effect it should have.
                        // outs has already been incremented, so this is "fewer than
                        // two out AFTER the play": a runner pushed to third with two
                        // away cannot be driven in by a sacrifice fly, which is the
                        // situation this exists to create.
                        // A ground ball to the right side moves him over; a fly
                        // ball deep enough to tag on does the same thing less often.
                        // Both are ways a runner reaches third without a hit, and
                        // the engine modelled neither.
                        // isGround is null when no batted-ball table is supplied, and
                        // then this whole mechanism must not exist -- including its
                        // random draw. Consuming one anyway would shift every later
                        // draw in the game and change box scores the layer is
                        // supposed to leave alone. The equivalence check caught
                        // exactly that: 0 of 111 fixtures matched with the layer off.
                        var advanceOdds = isGround === null ? 0 : (isGround ? 0.55 : 0.20);
                        if (advanceOdds > 0 && outs < 2 && bases[1] !== null && bases[2] === null
                            && random() < advanceOdds) {
                            bases[2] = bases[1]; bp[2] = bp[1]; bu[2] = bu[1];
                            bases[1] = null; bp[1] = null; bu[1] = false;
                        }
                    }
                }
            }
            if (brOf() && outs < 3 && !paErrorReach && !walkOffNow() && brMask() && (defSide.gameErrors || 0) < ERROR_GAME_CAP && ev !== 'hr' && ev !== 'bb' && ev !== 'so'
                && random() < (ev === 'b1' || ev === 'b2' || ev === 'b3' ? BR_K.errHit : BR_K.errOut) * (defSide.errRate / 0.028)) { paAdvErr = true; brErrorAdvance(); }
            // Event log for extra-base hits (SB/CS/SF/SAC/HBP already recorded inline).
            if (log) {
                if (ev === 'hr') logEvent({ type: 'HR', batter: bname(bi), pitcher: pitcher.name, outs: preOuts, runners: runnersOnBefore, rbi: rbi });
                else if (ev === 'b3') logEvent({ type: '3B', batter: bname(bi), pitcher: pitcher.name, rbi: rbi });
                else if (ev === 'b2') logEvent({ type: '2B', batter: bname(bi), pitcher: pitcher.name, rbi: rbi });
            }
            // TMR_EVENTLOG_20260723: a real pitch-by-pitch sequence replaces the old
            // sampled pitch count. Pitch count and strike count are now the length
            // and strike tally of an actual legal ball/strike progression, so the
            // pitch log and the box score cannot disagree.
            var paSeq = evPitchSequence(ev, paIsHbp, random);
            if (outs < 3 && held.length) holdRunners(paBefore);
            pitcher.acc.pitches = (pitcher.acc.pitches || 0) + paSeq.count;
            pitcher.acc.strikes = (pitcher.acc.strikes || 0) + paSeq.strikes;
            if (paSeq.pitches.length && paSeq.pitches[0].call !== 'B') pitcher.acc.fps = (pitcher.acc.fps || 0) + 1;
            for (var pz = 0; pz < paSeq.pitches.length; pz++) if (paSeq.pitches[pz].call === 'SS') pitcher.acc.whiff = (pitcher.acc.whiff || 0) + 1;
            if (el) {
                var paCode = ev === 'bb' ? (paIsHbp ? 'HBP' : 'BB')
                    : ev === 'so' ? 'K'
                    : ev === 'hr' ? 'HR' : ev === 'b3' ? '3B' : ev === 'b2' ? '2B' : ev === 'b1' ? '1B'
                    : paErrorReach ? 'E' : paSf ? 'SF' : paSac ? 'SH' : paGidp ? 'GIDP' : 'OUT';
                var isBip = paCode !== 'BB' && paCode !== 'HBP' && paCode !== 'K';
                if (!paKind && brOf()) paKind = paGidp || paSac ? 'GB' : paSf ? 'FB' : null;
                var bipDetail = isBip ? elBattedBall(ev, elHashSeed(el.gameId, el.seq + 1, bi, preOuts), paKind) : null;
                if (paCode === 'HR' && bipDetail) { paSeq.pitches[paSeq.pitches.length - 1].hr = true; }
                // WALKOFF_NARRATION_20260726: `runs > endLead` is the exact same
                // condition the half-inning loop checks right after this PA to decide
                // whether the game just ended - reusing it here means the narration
                // and the actual walk-off rule can never disagree.
                var isWalkOffPlay = evRuns.length > 0 && endLead !== undefined && endLead !== null && runs > endLead;
                elEmit(EL_TYPES.PA, {
                    batterId: paName, batterSlot: bi,
                    fieldersInvolved: bipDetail ? [{ pos: bipDetail.field, role: paErrorReach ? 'error' : (paCode === 'OUT' || paCode === 'GIDP' || paCode === 'SF' || paCode === 'SH' ? 'putout' : 'fielded') }] : [],
                    baseStateBefore: paBefore, baseStateAfter: baseSnapshot(),
                    runnerPitcher: paRunnerPitchers,
                    outsBefore: preOuts, outsAfter: outs,
                    scoreBefore: elScore(-evRuns.length),
                    scoreAfter: elScore(),
                    result: {
                        code: paCode,
                        bip: bipDetail,
                        ofAssist: paOfAssist,
                        advError: paAdvErr || undefined, airDp: paAirDp ? true : undefined, force: forceAt || undefined,
                        detail: elDescribePa(paCode, paName, pitcher && pitcher.name, bipDetail, evRuns, outs, paOfAssist ? (workloadV2() && paOfAssistBase ? paOfAssistBase : true) : false, isWalkOffPlay, paAdvErr, paAirDp, forceAt, !!paKind)
                    },
                    pitches: paSeq.pitches,
                    runsScored: evRuns.slice(),
                    rbi: rbi
                });
            }
            // RISP: official team line counts at-bats with runners in scoring position.
            if (rispAtBat && acc.ab > abBefore) {
                side.rispAb = (side.rispAb || 0) + 1;
                if (acc.h > hBefore) side.rispHits = (side.rispHits || 0) + 1;
            }
            if (preOuts === 2 && rbi > 0) side.twoOutRbi = (side.twoOutRbi || 0) + rbi;
            acc.rbi += rbi;
            side.idx++;
            // Walk-off: the game ends the moment the batting side takes the lead.
            if (endLead !== undefined && endLead !== null && runs > endLead) break;
            // Stage 3: injury / ejection / strategic pinch runner after the PA
            // (displayed game only). A hit-by-pitch carries the highest injury risk.
            if (el) {
                var reached = bases.indexOf(bi) >= 0 || paErrorReach;
                var mech = paIsHbp ? 'hit by pitch' : (reached ? 'baserunning collision/slide' : (ev === 'so' || ev === 'bb' ? 'swing/plate appearance' : 'fielding a batted ball'));
                var iRate = paIsHbp ? EL_INJURY.perHbp : (reached ? EL_INJURY.perBip : EL_INJURY.perPa);
                var removed = elMaybeInjury(bi, mech, iRate);
                // SAME_PA_INJURY_EJECTION_FIX_20260727: the old guard here was
                // `!removed`, which is also true for a "remains" injury (played
                // through, not forced out) - so a single PA could log both a
                // played-through injury AND an ejection for the same player. Gate
                // on el.lastInjuryFired instead: any injury roll this PA (removed
                // or not) rules out an ejection roll in the same PA.
                if (!removed && !el.lastInjuryFired) {
                    if (ev === 'so') removed = elMaybeEjection(bi, 'called strike three', EL_EJECT.perCloseCallPa);
                    else if (paIsHbp) removed = elMaybeEjection(bi, 'hit by pitch', EL_EJECT.perHbp);
                }
                if (!removed && reached && log.inning >= 8 && side.bench && side.bench.length && (b.speed || 1) < 1.0 && random() < 0.03) {
                    elSwapSlot(bi, 'PR', 'strategic move');
                }
            }
            if (outs < 3) maybeChange();
        }
        // Runners stranded in scoring position when the 3rd out was recorded.
        if (outs >= 3) {
            side.lisp2out = (side.lisp2out || 0) + (bases[1] !== null ? 1 : 0) + (bases[2] !== null ? 1 : 0);
            // MLB_BOXSCORE_LOB_20260623: charge the batter who made the inning-ending
            // out with the runners stranded on base (per-batter LOB, as on mlb.com).
            lineup[bi].acc.lob = (lineup[bi].acc.lob || 0) + bases.filter(function (x) { return x !== null; }).length;
        }
        // any runner still on his way when the winning run scored was left on base too
        var stranded = bases.filter(function (x) { return x !== null; }).length + held.length;
        side.lob = (side.lob || 0) + stranded;
        elEmit(EL_TYPES.INNING_END, {
            baseStateBefore: baseSnapshot(), baseStateAfter: [null, null, null],
            runnerPitcher: pitcherRefs(),
            outsBefore: outs, outsAfter: 0,
            scoreBefore: elScore(), scoreAfter: elScore(),
            result: { code: 'INNING_END', detail: 'End of the ' + (log ? log.half : '') + ' of the inning' },
            lob: stranded, runsThisHalf: runs, runsScored: [], rbi: 0
        });
        if (defSide && workloadV2()) defSide._halfEndPitcher = pitcher;
        return { runs: runs, errors: errors, gidp: gidp, ofAssists: ofAssists, lob: stranded };
    }
    // PITCHING_WORKLOAD_CAPS_20260725: realistic single-appearance ceilings so no
    // reliever is left in for starter-length innings. Measured in OUTS RECORDED
    // THIS GAME (the engine has no per-pitch fatigue model, so outs is the
    // workload proxy) across every pocket that arm has covered, regulation or
    // extras. CL/SU cap at 2 IP (an emergency multi-inning save is real; a 5-6
    // inning outing is not). RP/bridge caps at 3 IP, the traditional long-man
    // ceiling. SP/POS are uncapped here (SP already has its own starterOuts
    // model; POS is the position-player emergency arm with no realistic cap).
    // OPENER_BULLPEN_GAME_20260727: BULK is the "bulk reliever" who follows a true
    // opener (see evBuildSide's isOpenerGame detection) and is expected to cover
    // the bulk of the game's innings - a real 4-6 IP role, not a normal 3-IP
    // bridge man. 18 outs = 6 IP, the realistic ceiling for that role.
    var ROLE_OUT_CAP = { CL: 6, SU: 6, RP: 9, BULK: 18 };
    // MOP_UP_EFFECTIVENESS_20260727: bounded batter-favoring scale (same units as
    // evAnchorFactor/evScale's run-environment scaling) applied only while
    // evDefPitcher's mop-up flag is set for that half-inning. Kept modest and
    // capped well inside the range park/weather factors already use elsewhere in
    // this engine - see evDefPitcher for the trigger condition.
    var MOP_UP_FACTOR = 1.12;
    // ERROR_GAME_CAP_20260725: hard ceiling on reach-on-errors charged to one team in
    // one simulated game (see evPlayHalf). 2025 MLB mean is 0.504 errors/team-game;
    // a 5-6 error game is a real but multi-decade-rare outlier, so the independent
    // per-play roll is capped rather than left free to compound in a long game.
    var ERROR_GAME_CAP = 4;
    // INJURY_GAME_CAP_20260727: same reasoning as ERROR_GAME_CAP - the target rate
    // is ~0.25 injuries/team-game; a team suffering 4+ injuries in one simulated
    // game is a multi-decade-rare real outlier, not something an uncapped
    // per-event Bernoulli roll (doubled exposure in extra innings) should be free
    // to compound past.
    var INJURY_GAME_CAP = 3;
    // Where a manager starts looking at the bullpen rather than the scoreboard.
    // Real starts pile up at 95-105 and thin out fast past 110; this is the point
    // at which the next inning goes to someone else, not a hard cutoff mid-frame.
    var STARTER_PITCH_LIMIT = 100;
    // POSTSEASON_MODE_20261001: October pitch counts run shorter because every
    // game is high leverage and off days rest the pen. 92 is a modeling
    // assumption chosen to sit a little under the regular season limit, not a
    // published figure. Only read when side.postseason is set.
    // POSTSEASON_PITCH_LIMIT_20261023: measured on all 171 postseason games of
    // 2022-2025 (statsapi boxscores), starters' pitch counts ran p50 82 / p90 99
    // against the regular season's 88 / 100. The October leash is shorter in
    // outs, not much shorter in pitches. 92 capped the simulated p90 at 94.
    var POSTSEASON_PITCH_LIMIT = 97;
    // STARTER_PITCH_LIMIT_V2_20261030: with pitches per out corrected, a 100
    // limit put 15.5% of simulated starts at 100+ pitches against a real 10.2%
    // (700 real 2025-26 games); 98 measured 9.8% (105+: 2.1%, real 2.8%).
    // PITCH_COUNT_SHAPE_20261031: with real per-PA pitch counts (less spread),
    // 98 left 7.9% of starts at 100+ (real 10.2%); 99 measured 11.5%.
    var STARTER_PITCH_LIMIT_V2 = 99;
    function starterPitchLimit(side) {
        var nl = !side.postseason && nrLen(side); if (nl) return clamp(99 + NR_LEN.lo + (nl - 15.8) * NR_LEN.l, 60, 108);
        if (!side.postseason && workloadV2() && side.spPitchLimit) return side.spPitchLimit;
        return side.postseason ? POSTSEASON_PITCH_LIMIT : (workloadV2() ? STARTER_PITCH_LIMIT_V2 : STARTER_PITCH_LIMIT);
    }
    // STARTER_PITCH_LIMIT_BY_PITCHER_20261101: one leash for every starter flattened
    // the real spread. 871 real 2025 starts by regular starters (gs >= 4, half his
    // games started), by his season pitches per appearance as of the game date:
    //   pitches/app    under 80   80-86   86-90   90-94   94+
    //   real 100+ %        3.3     5.9    11.2    16.1   35.5
    //   real 6+ IP %      31.7    31.0    43.9    49.8   58.7
    //   engine 100+ %      7.8     9.0    10.1    11.6   12.4  (fixed 99)
    //   engine 6+ IP %    32.2    35.5    38.1    42.0   41.6
    // His limit is now 99 + (pitches per appearance - 88), held to [97, 106]. Paired
    // 7,000 games (same seeds): bucket error 100+ 9.7 -> 4.1 pts, 6+ IP 8.6 -> 5.3,
    // outs 0.72 -> 0.49; runs, hits, walks, strikeouts and the scoring tails unchanged;
    // pitchers per team-game 4.38 -> 4.36 (real 4.32). Swingmen, openers and a
    // pitcher with no line keep the league limit; October keeps its own.
    var STARTER_LIMIT_MID_PPS = 88, STARTER_LIMIT_LO = 97, STARTER_LIMIT_HI = 106;
    function evStarterPitchLimit(starter) {
        if (!workloadV2() || !starter || !starter.mlbId) return null;
        var st = cachedPlayerStat(starter.mlbId, 'pitching'); if (!st) return null;
        var gs = Number(st.gamesStarted || 0), gp = Number(st.gamesPitched || st.gamesPlayed || 0), np = Number(st.numberOfPitches || 0);
        if (gs < 4 || !gp || gs / gp < 0.5 || !np) return null;
        return Math.round(clamp(STARTER_PITCH_LIMIT_V2 + (np / gp - STARTER_LIMIT_MID_PPS), STARTER_LIMIT_LO, STARTER_LIMIT_HI));
    }
    // STARTER_HAS_GAS_20261030: the planned length is drawn before the first
    // pitch, so an efficient starter was lifted at his plan with pitches to
    // spare: real starts ending at 12-14 outs with 3 or fewer earned runs are
    // 8.9% of starts at a median 80 pitches; the engine had 14% at 64-74. A
    // regular season starter under 65 pitches with 3 or fewer earned runs is not
    // lifted for the plan; he gets the next inning (re-checked every inning, at
    // most two past the plan). October keeps its own quicker leash. Measured on
    // 700 real 2025-26 games x 4: 6+ inning starts 27.5% -> 33.7% (real 35.6%),
    // 5+ 59.1% -> 67.2% (67.9%), pitchers per team-game 4.55 -> 4.45 (4.32).
    var STARTER_EFFICIENT_PITCHES = 65;
    // STARTER_LEN_FROM_STARTS_20261101: an opener is planned short however few
    // pitches he has thrown (real openers: 5.1 outs, 32 pitches); neither the
    // has-gas nor the cruising extension applies to him.
    function evOpenerSide(side) { return workloadV2() && !!side.isOpener; }
    function evStarterHasGas(side, sp) {
        return !evOpenerSide(side) && !side.postseason && (sp.pitches || 0) < (nrLen(side) ? STARTER_EFFICIENT_PITCHES + (nrLen(side) - 15.8) * NR_LEN.g : STARTER_EFFICIENT_PITCHES) && (sp.er || 0) <= 3;
    }
    // STARTER_HOOK_CALIBRATION_20261024: inning-boundary headroom (see evActivePitcher).
    var STARTER_BOUNDARY_HEADROOM = 10;
    // A typical inning's pitches: the headroom a starter needs to be sent back out.
    var STARTER_PITCHES_PER_INNING = 16;
    function armOutsThisGame(p) { return (p.acc && p.acc.outs) || 0; }
    // POSTSEASON_MODE_20261001: per appearance out cap. capOverride is only ever
    // set by the postseason path (a closer allowed a seven out save in an
    // elimination game); undefined everywhere else, so this is ROLE_OUT_CAP.
    // RELIEVER_ROLE_WORKLOAD_20261023: role-specific limits on being sent back out
    // for ANOTHER inning (armUnderCap is only read at inning boundaries and when
    // choosing an arm). Measured on real boxscores, closers (team saves leader):
    //                     4+ outs   7+ outs   35+ pitches
    //   2025 regular        10.0%      0.0%        1.5%
    //   2022-25 postseason  31.5%      1.2%        2.4%
    // The engine let a closer start an inning with up to 5 outs already
    // recorded, so a 7th-inning entry rode through the 9th (2 2/3 IP, 41 pitches
    // in the reported game; 20.7% of simulated postseason closer outings went
    // 7+ outs). Now a closer starts a new inning only with fewer than 4 outs
    // (so a full 8th plus the 9th, the real six-out save, stays possible) and
    // under his pitch ceiling. Every relief role gets a pitch ceiling for
    // starting another frame; BULK (behind an opener) is the long role.
    // GAME_REALISM_20261030 (workloadV2 only; the flag-off path is unchanged).
    // Measured on the same 700 real 2025-26 games x 4 with real rosters
    // (statsapi boxscores, identical counting both sides), before -> after (real):
    //   relief outings <=2 outs 24.1% -> 20.9% (21.3), exactly 3 outs 49.0 -> 54.4
    //   (54.0), 4-6 outs 22.3 -> 19.4 (19.3), 7+ 4.5 -> 5.3 (5.5); 30+ pitch
    //   outings 16.2 -> 14.5 (12.6); position players pitching 3.9% -> 2.0% of
    //   team-games. RELIEF_INNING_HEADROOM: a reliever who has pitched goes back
    //   out for another inning only with an inning's worth of pitches left under
    //   his ceiling (he was sent out at 25 pitches and finished at 40).
    //   LONG_RELIEF_*: the first RP in before the 15th out is the long man (real
    //   long relief exists; the engine had almost none). POS_WILLING: a club down
    //   8+ late uses a position player about half the time, not every time.
    //   OOB_*: outs on the bases (runner thrown out going first to third, batter
    //   thrown out stretching): the engine made 0.4 fewer such outs a team-game
    //   than real, which is why it sent 0.5 extra batters to the plate and
    //   recorded too many hits.
    var ROLE_OUT_CAP_V2 = { CL: 4, SU: 6, RP: 9, BULK: 18 }; var OOB_FIRST_TO_THIRD = 0.07, OOB_STRETCH = 0.012; var POS_WILLING = 0.5; var LONG_RELIEF_BEFORE_OUTS = 15, LONG_RELIEF_EXTRA = 20;
    var RELIEF_PITCH_CEILING = { CL: 25, SU: 28, RP: 32, BULK: 75 }; var RELIEF_INNING_HEADROOM = 13;
    function armCap(p) {
        var cap = p.capOverride || (workloadV2() ? ROLE_OUT_CAP_V2 : ROLE_OUT_CAP)[p.role];
        // A reliever the workload ledger marks limited (worked hard in the last
        // two or three days) is a one-inning arm tonight.
        if (workloadV2() && p.limited && cap) cap = Math.min(cap, 3);
        return cap;
    }
    // .removed is the hard "left the game, can never return" flag (mirrors real
    // baseball substitution rules). armUnderCap folds it in: a removed arm is
    // never eligible again regardless of how few outs it recorded.
    function armUnderCap(p) {
        if (p.removed || p.unavailable) return false;
        var cap = armCap(p);
        if (workloadV2() && RELIEF_PITCH_CEILING[p.role]) {
            // The postseason ceiling is five pitches higher: one more hitter.
            // The postseason ceiling is five pitches higher (one more hitter) for
            // everyone but the closer: October closers still rarely pass 35.
            var ceiling = RELIEF_PITCH_CEILING[p.role] + (p._long ? LONG_RELIEF_EXTRA : 0) + (p.capOverride ? 10 : 0) + (p._postseason && p.role !== 'CL' ? 5 : 0) - (p.limited ? 8 : 0);
            if (((p.acc && p.acc.pitches) || 0) >= ceiling) return false; if (p.role !== 'BULK' && ((p.acc && p.acc.bf) || 0) > 0 && ((p.acc.pitches || 0) + RELIEF_INNING_HEADROOM) > ceiling) return false;
            // HIT_AT_BOUNDARY_20261023: a reliever who has been squared up this
            // outing (3+ hits) is not sent back out for another inning, whatever
            // his outs and pitches. The 12,000-game suite found the line it
            // allows: 4 hits in one frame, back out, a 5th, 1 2/3 IP 5 H 0 R
            // (real baseball: 0 such lines in 14,003 outings of 2 IP or less).
            if (p.role !== 'BULK' && ((p.acc && p.acc.bf) || 0) > 0 && ((p.acc.h || 0) - (p._apptStartHits || 0)) >= 3) return false;
        }
        return !cap || armOutsThisGame(p) < cap;
    }
    // CLOSER_ENTRY_20261023: when a closer may FIRST come into a game. Before
    // this, any mid-inning change simply took the next arm in the ladder, and
    // the closer is the top rung, so a 7th-inning change could bring him in
    // (25% of simulated postseason closer outings started before the 8th). A
    // closer now enters only:
    //   in the 9th or later (any situation the schedule gives him);
    //   in the 8th mid-inning with the lead 0-3: the four or five out save;
    //   in the 8th at the start of the inning in a postseason elimination game
    //     with the lead 0-3 (the existing CLOSER_FLOOR=21 rule);
    //   in the 7th mid-inning in a postseason elimination game with the lead
    //     0-2: the all-hands case, modeled explicitly.
    // lead is the defending club's lead (negative when trailing).
    function closerEntryOk(side, outsNow, lead, midInning) {
        // CLOSER_NOT_WHEN_TRAILING_20261031: from the ninth on the closer was
        // allowed in any score, so a club down three in the top of the ninth sent
        // out its closer. Measured on 1,400 seeded team-games: the closer entered
        // trailing in 18.0% of team-games; on the same 1,400 real 2025-26
        // team-games (statsapi play-by-play, the club's saves leader) 3.6%. A
        // trailing club now goes to the rest of the pen; level or ahead, and any
        // tie in extras, is unchanged.
        if (outsNow >= 24) return !(workloadV2() && Number.isFinite(lead) && lead < 0);
        if (lead === null || lead === undefined || !Number.isFinite(lead)) return false;
        if (outsNow >= 21 && lead >= 0 && lead <= 3) return midInning || !!(side.postseason && side.elimination);
        if (outsNow >= 18 && midInning && side.postseason && side.elimination && lead >= 0 && lead <= 2) return true;
        return false;
    }
    function evIsReliefArm(p) { return !!p && (p.role === 'CL' || p.role === 'SU' || p.role === 'RP' || p.role === 'BULK'); }
    // The arm a manager goes to when the scheduled one is not allowed (closer too
    // early) or is spent: an unused, rested relief arm under his limits,
    // preferring the highest leverage rung below the closer. Null when the
    // named bullpen has nobody left.
    // preferLow: early in a game (a starter knocked out or hurt), the manager
    // wants length from the low-leverage end of the pen, not his setup man.
    function evUnusedReliefArm(side, excludeCloser, preferLow) {
        var arms = side.pitchers, best = null;
        for (var i = 1; i < arms.length; i++) {
            var p = arms[i];
            if (!evIsReliefArm(p) || p.removed || p.unavailable || p === side._halfEndPitcher) continue;
            if (excludeCloser && p.role === 'CL') continue;
            if (((p.acc && p.acc.bf) || 0) > 0 || !armUnderCap(p)) continue;
            best = p; // later index = higher leverage rung
            if (preferLow) break;
        }
        return best;
    }
    // MANAGER_DECISION_REASONS_20261023: why an arm left at an inning boundary,
    // read from the same state that made the decision, never invented after.
    function evBoundaryChangeReason(side, p, outsRecorded) {
        var a = p.acc || {}, pc = a.pitches || 0;
        if (p.role === 'SP') {
            var limit = starterPitchLimit(side);
            if (pc >= limit) return 'pitch count (' + pc + ')';
            if ((a.er || 0) >= 4) return 'removed after allowing ' + a.er + ' earned runs';
            var why = 'planned workload reached (' + pc + ' pitches';
            if ((a.bf || 0) >= 18) why += ', lineup turning over a third time';
            if (side.postseason) why += ', postseason bullpen plan';
            return why + ')';
        }
        if (p.role === 'POS') return 'position player finished his inning';
        var ceiling = RELIEF_PITCH_CEILING[p.role];
        if (ceiling && pc >= ceiling) return 'reliever pitch limit (' + pc + ' pitches)';
        var cap = armCap(p);
        if (cap && armOutsThisGame(p) >= cap) return 'workload limit for his role (' + armOutsThisGame(p) + ' outs)';
        return 'bullpen plan: next inning assigned to another reliever';
    }
    // The generic depth reliever (the named staff is the five or six arms with
    // real stats worth tracking; a real club carries eight). Created once.
    function evDepthArm(side) {
        // Under the flag: once the current depth arm is spent or removed, the
        // next one comes from the roster (reliever, then in October a rotation
        // starter as the long man), and the generic arm only after that.
        var needNew = !side.depthArm;
        if (workloadV2() && side.depthArm && (side.depthArm.removed || !armUnderCap(side.depthArm))) {
            var more = (side.reservePen && (side._reserveNext || 0) < side.reservePen.length) || !side._genericDepthMade;
            if (more) needNew = true;
        }
        if (needNew) {
            // A real reliever from the active roster who was not in the named
            // ladder, when one exists (his own rates); otherwise the generic arm.
            var res = null;
            while (workloadV2() && side.reservePen && (side._reserveNext || 0) < side.reservePen.length && !res) {
                var cand = side.reservePen[side._reserveNext || 0];
                side._reserveNext = (side._reserveNext || 0) + 1;
                var cw = bullpenWorkloadOf(side.team, cand.mlbId);
                // Out tonight per the ledger, or a starter who pitched in the last
                // three days: not an option.
                if (cw && (cw.availability === 'unavailable' || (cand.long && cw.daysRest !== null && cw.daysRest < 3))) continue;
                if (side._seriesUnavailable && side._seriesUnavailable[cand.name]) continue;
                res = cand;
            }
            if (!res && side._genericDepthMade && side.depthArm) return side.depthArm; // only one generic arm
            if (!res) side._genericDepthMade = true;
            var depthArm = res
                ? { name: res.name, vec: evPitcherVector({ mlbId: res.mlbId }, 100), acc: evNewPit(), role: res.long ? 'BULK' : 'RP', hand: res.hand || null, gbShare: bbShareOf('pitchers', res.mlbId), seasonEra: seasonEraOf(res.mlbId), mlbId: res.mlbId || null, _postseason: !!side.postseason, _entryReason: res.long ? 'rotation starter used in long relief' : null }
                : { name: (side.team && side.team.abbreviation ? side.team.abbreviation + ' ' : '') + 'emergency reliever', vec: evStaffVector(side.team, true), acc: evNewPit(), role: 'RP', hand: null, _postseason: !!side.postseason };
            side.pitchers.push(depthArm);
            side.depthArmIdx = side.pitchers.length - 1;
            side.depthArm = depthArm;
        }
        return side.depthArm;
    }
    // STARTER_EFFECTIVENESS_20261023: has the starter been efficient enough, with
    // enough pitches left, that tonight's manager would send him back out?
    function evStarterCruising(side, sp) {
        var spLimit = starterPitchLimit(side);
        var runners = (sp.h || 0) + (sp.bb || 0) + (sp.hbp || 0);
        if (evOpenerSide(side)) return false;
        return (sp.pitches || 0) + STARTER_PITCHES_PER_INNING <= spLimit
            && (sp.r || 0) <= (side.postseason ? 1 : 2)
            && runners <= Math.floor((sp.outs || 0) / 3) + (side.postseason ? 0 : 1);
    }
    function evActivePitcher(side, outsRecorded, extraInnings, defRuns, oppRuns, oppHand) {
        // starterOutsGame: per-game sampled hook point (real starters do not throw
        // an identical inning count every outing); falls back to the season mean.
        var starterOuts = side.starterOutsGame || side.starterOuts;
        var arms = side.pitchers;
        // STARTER_ROCKY_HOOK_20260726: the pre-game sampled length above is a fixed
        // target set before a single pitch is thrown - real managers pull a starter
        // who is getting shelled well before that, "he doesn't have it today"
        // regardless of expected workload. Only fires with at least 2 innings in
        // (6 outs, so one bad frame that could still stabilize isn't an instant
        // hook) and only for a genuinely bad line (5+ earned runs in under 5
        // innings, or 6+ in under 6) - a real quick-hook threshold, not a hair
        // trigger that would look erratic across many merely-mediocre starts.
        if (arms.length && !arms[0].removed && outsRecorded < starterOuts) {
            var spAcc = arms[0].acc, spOuts = spAcc.outs || 0, spEr = spAcc.er || 0;
            if (spOuts >= (workloadV2() ? 9 : 6) && (!workloadV2() || (spAcc.pitches || 0) >= 70) && ((spOuts < 15 && spEr >= 5) || (spOuts < 18 && spEr >= 6))) { // STARTER_HOOK_CALIBRATION_20261024: three innings in under the flag
                starterOuts = Math.min(starterOuts, spOuts);
            }
            // POSTSEASON_MODE_20261001: a quicker hook in October, one earned run
            // sooner than the regular season rule above (assumption).
            if (side.postseason && spOuts >= 6 && ((spOuts < 15 && spEr >= 4) || (spOuts < 18 && spEr >= 5))) {
                starterOuts = Math.min(starterOuts, spOuts);
            }
            // WORKLOAD_V2_20260827: the pitch count, which nothing was watching.
            //
            // A real starter comes out somewhere around a hundred pitches almost
            // regardless of how the innings are going, and a manager who lets one
            // pass 110 is making news. The engine had no such limit -- its 90th
            // percentile start was 123 pitches against a real 100 -- because the
            // only things that could pull a starter were an out target fixed before
            // the game and a five-run hook. This is the inning-boundary version: he
            // finishes the frame he is in, then hands it over.
            // STARTER_HOOK_CALIBRATION_20261024: he is not sent out for another frame
            // within 10 pitches of the limit. Measured on the same 700 games: 28.7% of
            // simulated starts reached 100 pitches against a real 10.2% (105+: 9.3% vs 2.8%).
            if (workloadV2() && (spAcc.pitches || 0) + STARTER_BOUNDARY_HEADROOM >= starterPitchLimit(side)) {
                starterOuts = Math.min(starterOuts, spOuts);
            }
        }
        // STARTER_EFFECTIVENESS_20261023: the planned length is a plan, not a
        // stopwatch. The out target above is drawn before the first pitch, so a
        // starter who was cruising (1 hit, 62 pitches through 4 2/3 in the
        // reported World Series game) was lifted exactly as if he were laboring.
        // Real managers ride a starter who is dealing and has pitches left. At an
        // inning boundary at or past the plan, a starter who has the pitches for
        // another frame and has been efficient gets one more inning, re-checked
        // each inning, up to two past the plan. Whether this manager rides a hot
        // starter at all is drawn once per game (_spRide, see evSimGame), so
        // the times-through-the-order quick hook still happens on some nights.
        if (workloadV2() && arms.length && !arms[0].removed && side.minArmIdx === 0
            && outsRecorded >= starterOuts && outsRecorded % 3 === 0 && outsRecorded < 27
            && evStarterHasGas(side, arms[0].acc) && outsRecorded < (side._spPlanOuts || starterOuts) + 6) {
            side.starterOutsGame = outsRecorded + 3;
            starterOuts = side.starterOutsGame;
        }
        if (workloadV2() && arms.length && !arms[0].removed && side._spRide && side.minArmIdx === 0
            && outsRecorded >= starterOuts && outsRecorded % 3 === 0 && outsRecorded < 27) {
            if (evStarterCruising(side, arms[0].acc) && outsRecorded < (side._spPlanOuts || starterOuts) + 6) {
                side.starterOutsGame = outsRecorded + 3;
                starterOuts = side.starterOutsGame;
                side._spExtended = (side._spExtended || 0) + 1;
            }
        }
        if (arms.length <= 1) return arms[0];
        // minArmIdx floors the selection: once a mid-inning change has advanced to a later
        // arm, the next inning never reverts to an earlier one (no using the closer in the
        // 6th then the setup man in the 7th).
        var floor = side.minArmIdx || 0;
        function pick(i) { return arms[Math.max(i, floor)]; }
        // Multi-arm sequencing: the LAST arm is the closer, reserved for the 9th-
        // inning pocket (defensive out 24+) and any later relief. The middle arms
        // (bridge, setup) split the outs between the starter's exit and the 9th, in
        // order, so the highest-leverage arm (setup) covers the latest pocket.
        var closerIdx = arms.length - 1;
        // LADDER_END_20261023: depth arms are appended to the staff during a game
        // now (evDepthArm), so "the last arm is the closer" no longer holds. The
        // ladder ends at the named staff; the closer is found by role.
        if (workloadV2()) {
            var ladderEnd = Math.min(arms.length, side._baseArms || arms.length) - 1;
            closerIdx = ladderEnd;
            for (var li = 1; li <= ladderEnd; li++) if (arms[li].role === 'CL') closerIdx = li;
        }
        var CLOSER_FLOOR = 24; // 9th inning begins at the 24th defensive out
        // POSTSEASON_MODE_20261001: in an elimination game the closer can be asked
        // for a four out (or longer) save: with a lead of one to three runs or a
        // tie, he may enter at the start of the 8th. Assumption, gated on
        // side.elimination which only the postseason path sets.
        var psLead = (Number.isFinite(defRuns) && Number.isFinite(oppRuns)) ? defRuns - oppRuns : null;
        if (side.postseason && side.elimination && psLead !== null && psLead >= 0 && psLead <= 3) CLOSER_FLOOR = 21;
        // BULLPEN_FATIGUE_ROTATION_20260725: fallback once every scheduled pocket is
        // spoken for (past the 9th in regulation, or ANY extra inning - there is no
        // fixed pocket left there at all). Picks whichever relief arm is still
        // eligible - never one already substituted out (.removed, folded into
        // armUnderCap) - preferring one still under its role cap; only when every
        // arm is spent does it fall back to the least-fatigued regardless of cap
        // (evDefPitcher's marathon-emergency rule is the real escape valve past
        // that). Deliberately ignores minArmIdx/floor: that ratchet exists only to
        // stop a same-appearance revert; a genuinely UNUSED arm (e.g. the setup man
        // never needed because the starter went 8 strong) must still be reachable
        // even though its scheduled pocket index is "behind" where the game has
        // since moved on to.
        function freshestArm() {
            var candidates = [];
            for (var i = 1; i < arms.length; i++) {
                var p = arms[i];
                if ((p.role === 'CL' || p.role === 'SU' || p.role === 'RP' || p.role === 'BULK') && !p.removed) candidates.push(p);
            }
            // POSTSEASON_MODE_20261001: an arm ruled out by series workload is not
            // a candidate unless every arm is ruled out (then the least used goes).
            if (side.postseason || workloadV2()) {
                var rested = candidates.filter(function (p) { return !p.unavailable; });
                if (rested.length) candidates = rested;
            }
            if (!candidates.length) return arms[closerIdx];
            var fresh = candidates.filter(function (p) { var cap = armCap(p); return !cap || armOutsThisGame(p) < cap; });
            var pool = (fresh.length ? fresh : candidates).slice().sort(function (a, b) { return armOutsThisGame(a) - armOutsThisGame(b); });
            // RELIEVER_MATCHUP_20260727: workload/freshness stays the PRIMARY factor
            // (a manager doesn't burn his best-rested arm on a handedness whim) -
            // this only breaks a tie among arms that are practically equally fresh
            // (within one inning's workload of the least-used candidate), preferring
            // whichever arm's throwing hand matches the upcoming batter's. A real,
            // common tactic (same-side reliever for a same-side bat) this engine
            // previously had zero handedness input into WHICH arm gets picked -
            // platoon splits already affected the AT-BAT once a pitcher was chosen
            // (PLATOON_VS_RELIEVER_20260623), but never the selection itself.
            if (oppHand && pool.length > 1) {
                var minOuts = armOutsThisGame(pool[0]);
                var tier = pool.filter(function (p) { return armOutsThisGame(p) - minOuts <= 3; });
                var matched = tier.filter(function (p) { return p.hand === oppHand; });
                if (matched.length) return matched.sort(function (a, b) { return armOutsThisGame(a) - armOutsThisGame(b); })[0];
            }
            return pool[0];
        }
        if (extraInnings) return freshestArm();
        // Scheduled pocket for this point in the game, same three zones as before
        // an out-cap ever existed: the starter while under his sampled length, then
        // bridge -> setup -> closer splitting the innings up to the 9th.
        var scheduledIdx;
        if (outsRecorded < starterOuts) {
            scheduledIdx = 0;
        } else if (outsRecorded >= Math.max(starterOuts, CLOSER_FLOOR)) {
            // CLOSER_LEVERAGE_20260727: a real closer is a save-situation
            // specialist, not an automatic 9th-inning assignment - he does not
            // pitch a comfortable non-save laugher. Once the lead is safely past
            // any real save territory (5+ runs; real MLB's own save rule caps at
            // a 3-run lead, so this stays a run more conservative than strictly
            // necessary rather than pulling him out of a game he might reasonably
            // still finish), the setup/bridge arm takes the 9th instead, keeping
            // the closer fresh for an actual save chance. A genuine save, tie, or
            // close/trailing situation is unaffected - scheduledIdx still resolves
            // to the closer exactly as before.
            var midCount0 = closerIdx - 1;
            if (Number.isFinite(defRuns) && Number.isFinite(oppRuns) && (defRuns - oppRuns) >= 5 && midCount0 > 0 && armUnderCap(pick(midCount0))) {
                scheduledIdx = midCount0;
            } else {
                scheduledIdx = closerIdx;
            }
        } else {
            var midCount = closerIdx - 1; // arms between the starter and the closer
            if (midCount <= 0) {
                scheduledIdx = closerIdx;
            } else {
                var span = CLOSER_FLOOR - starterOuts;
                // RELIEF_SHARE_20260827: the middle innings are not divided evenly.
                //
                // Splitting the span from the starter's exit to the ninth equally
                // across however many middle arms exist gave the first man out of
                // the pen 2.92 outs against a real 3.93, because with a deeper staff
                // each equal slice got smaller. Real bullpens are front-loaded: the
                // first reliever often covers two innings and the arms behind him
                // cover one apiece. Measured by sequence on 4,860 real team-games,
                // relief outings run 3.93, 3.25 and 3.02 outs -- a declining share,
                // not a flat one. These weights reproduce that shape; they do not
                // change the total, only who covers which part of it.
                var RELIEF_SHARE = workloadV2() ? [1.50, 1.12, 1.00, 1.00, 1.00] : [1, 1, 1, 1, 1];
                // STARTER_LEN_FROM_STARTS_20261101: behind an opener the first arm is
                // the bulk man, and a share of 1.5 of the span left him about five
                // outs. Real bulk relievers (the second arm when the listed starter
                // had no start yet, 55 real 2025 games) worked 7.45 outs and those
                // games used 4.84 pitchers; his pocket is now BULK_POCKET_OUTS long
                // and the arms behind him split the rest as before.
                if (workloadV2() && side.isOpener && arms[1] && arms[1].role === 'BULK' && midCount > 1 && span > BULK_POCKET_OUTS + 3) {
                    var restW = 0;
                    for (var rw = 1; rw < midCount; rw++) restW += (RELIEF_SHARE[rw] || 1);
                    RELIEF_SHARE = [BULK_POCKET_OUTS * restW / (span - BULK_POCKET_OUTS)].concat(RELIEF_SHARE.slice(1));
                }
                var k = 0;
                if (span > 0 && midCount > 0) {
                    var total = 0, wi;
                    for (wi = 0; wi < midCount; wi++) total += (RELIEF_SHARE[wi] || 1);
                    var pos = ((outsRecorded - starterOuts) / span) * total;
                    var acc2 = 0;
                    for (wi = 0; wi < midCount; wi++) {
                        acc2 += (RELIEF_SHARE[wi] || 1);
                        if (pos < acc2) break;
                    }
                    k = clamp(wi, 0, midCount - 1);
                }
                scheduledIdx = 1 + k;
                // POSTSEASON_MODE_20261001: leverage, not the calendar. From the
                // 7th inning on in a game within two runs, the best non closer arm
                // (the setup man, last before the closer in the ordering) takes the
                // ball instead of whoever the regular season schedule would use.
                if (side.postseason && psLead !== null && Math.abs(psLead) <= 2 && outsRecorded >= 18 && midCount > 1 && armUnderCap(pick(closerIdx - 1))) {
                    scheduledIdx = Math.max(scheduledIdx, closerIdx - 1);
                }
            }
        }
        // WORKLOAD_CAP_20260725: whatever the schedule says, never hand an arm more
        // innings than a realistic single outing - advance forward (never backward,
        // via floor) past anything already at/over its role cap or already
        // substituted out. This also covers the case a mid-inning change promoted a
        // reliever into the STARTER's pocket after an early knockout (scheduledIdx
        // 0 no longer means "the starter"; pick(0) already resolves through floor to
        // whoever replaced him, and that arm needs the same cap enforcement). If
        // even the closer pocket is spent, fall back to the freshest relief arm.
        var idx = Math.max(scheduledIdx, floor);
        while (idx < closerIdx && !armUnderCap(pick(idx))) idx++;
        var finalPick = pick(idx);
        // A late pocket whose arm is spent or out tonight (the closer worked the
        // last three days) goes to the next best rung, not the least-used arm.
        if (workloadV2() && !armUnderCap(finalPick) && idx >= closerIdx - 1) {
            for (var dn = Math.min(idx, closerIdx) - 1; dn >= 1; dn--) if (armUnderCap(arms[dn])) return arms[dn];
        }
        return armUnderCap(finalPick) ? finalPick : freshestArm();
    }
    // A position player on the mound: real teams down big late send a hitter out to
    // soak innings and save the bullpen. Lobs strikes -> almost no strikeouts, lots of
    // contact, the occasional long ball. Built from one of the defending side's own
    // hitters (a corner IF / DH, the usual volunteers).
    var POSITION_PITCHER_VEC = { so: 0.045, bb: 0.075, hr: 0.050, hitFactor: 1.22 };
    function evMakePositionPitcher(side) {
        var lineup = side.lineup || [];
        /**
         * POSITION_PITCHER_POOL_20260827: a different man each time.
         *
         * A club that has already sent one hitter to the mound and is still being
         * scored on sends another. It cannot send the same one twice: returning
         * him leaves an arm on the mound that can never be relieved, which is how
         * one-inning relievers ended up allowing nine and twelve hits.
         *
         * Gated. With the flag off this is exactly the shipped selection, same
         * candidates in the same order, so the flag-off path stays byte-identical.
         */
        var POS_ELIGIBLE = new RegExp('1B|3B|2B|DH|SS|C' + String.fromCharCode(92) + 'b', 'i');
        var pool = lineup;
        if (workloadV2()) {
            var used = side._posPitcherPids || (side._posPitcherPids = {});
            pool = lineup.filter(function (b) { return !used[b.pid || b.playerName]; });
        }
        var cand = pool.filter(function (b) { return POS_ELIGIBLE.test(String(b.rawPos || '')); });
        // If every hitter has already been to the mound -- possible deep in a
        // marathon -- fall back to the whole lineup rather than returning nothing.
        // Returning nothing leaves an arm out there that cannot be relieved, which
        // is the exact failure this pool exists to prevent.
        if (!pool.length) pool = lineup;
        var cand2 = cand.length ? cand : pool.filter(function (b) { return POS_ELIGIBLE.test(String(b.rawPos || '')); });
        var pick = cand2.length ? cand2[cand2.length - 1] : pool[pool.length - 1];
        if (!pick) return null;
        var nm = (pick.playerName || pick.name || 'Position player').replace(/\s*\([^)]*\)\s*$/, '');
        // Unnamed (synthetic) lineups: two position players must not share a box
        // score name, or the game log cannot tell them apart.
        if (workloadV2()) {
            var base = nm, n2 = 2;
            while ((side.pitchers || []).some(function (p) { return String(p.name).indexOf(nm + ' (') === 0; })) nm = base + ' ' + (n2++);
        }
        // POS_PITCHER_PID_SYNC_20260727: carry the source batter's pid so a later
        // injury/ejection on him AS A BATTER (elSwapSlot) can mark this pitcher
        // object .removed too - see elSwapSlot.
        if (workloadV2() && side._posPitcherPids) side._posPitcherPids[pick.pid || pick.playerName] = true;
        return { name: nm + ' (' + (pick.rawPos || 'IF') + ', position player)', vec: POSITION_PITCHER_VEC, acc: evNewPit(), role: 'POS', hand: null, isPositionPlayer: true, pid: pick.pid || null };
    }
    // POSITION_PLAYER_PITCHING_20260629: pick the defending arm, but in a deep blowout
    // (down 8+ in the 8th inning or later) send a position player instead of burning a
    // real reliever. The pos pitcher is appended once and pinned via minArmIdx; the
    // per-game reset truncates it so win-probability resampling never accumulates arms.
    // RELIEVER_MATCHUP_20260727: the upcoming leadoff batter's bat side for the
    // half about to be played - real batSide data when available, null otherwise
    // (matches freshestArm's own null-safe check, a no-op for synthetic teams).
    function evNextBatterHand(side) {
        var b = side && side.lineup && side.lineup[(side.idx || 0) % 9];
        return (b && b.batSide) || null;
    }
    // EVERY_EXIT_RECORDED_20261023: the blowout and exhausted-bullpen branches
    // of evDefPitcherCore return early, before the code that marks the outgoing
    // arm as removed, so the man they replaced could be scheduled again later
    // (re-entry, illegal). Every boundary hand-off now passes through here.
    function evDefPitcher(side, outsRecorded, defRuns, oppRuns, inn, oppHand) {
        if (!workloadV2()) return evDefPitcherCore(side, outsRecorded, defRuns, oppRuns, inn, oppHand);
        var before = side._halfEndPitcher || side._activePitcher;
        side._boundaryChangeReason = null;
        var chosen = evDefPitcherCore(side, outsRecorded, defRuns, oppRuns, inn, oppHand);
        if (before && chosen && chosen !== before) {
            if (((before.acc && before.acc.bf) || 0) > 0) before.removed = true;
            if (!side._boundaryChangeReason) {
                side._boundaryChangeReason = chosen.role === 'POS'
                    ? ((oppRuns - defRuns) >= 8 ? 'position player pitching, trailing by ' + (oppRuns - defRuns) + ' late' : 'bullpen exhausted')
                    : evBoundaryChangeReason(side, before, outsRecorded);
            }
            if (!before._exitReason) before._exitReason = side._boundaryChangeReason;
        }
        side._activePitcher = chosen;
        return chosen;
    }
    function evDefPitcherCore(side, outsRecorded, defRuns, oppRuns, inn, oppHand) {
        // A position player squared up for 3+ hits is not sent back out for
        // another inning; the next volunteer goes (HIT_AT_BOUNDARY_20261023).
        if (workloadV2() && side.posPitcher && !side.posPitcher.removed && ((side.posPitcher.acc.h || 0) - (side.posPitcher._apptStartHits || 0)) >= 3) side.posPitcher.removed = true;
        if (inn >= 7 && (oppRuns - defRuns) >= 8 && (!workloadV2() || side._posWilling)) {
            if (workloadV2() && side.posPitcher && side.posPitcher.removed) side.posPitcher = null;
            if (!side.posPitcher) {
                var pp = evMakePositionPitcher(side);
                if (pp) { side.pitchers.push(pp); side.posPitcherIdx = side.pitchers.length - 1; side.posPitcher = pp; }
            }
            if (side.posPitcher) { side.minArmIdx = side.posPitcherIdx; return side.posPitcher; }
        }
        var extraInnings = inn >= 9;
        // BULLPEN_EXHAUSTION_EMERGENCY_20260725: applies in REGULATION or extras,
        // not just late innings. The engine only names 3 relief arms (the ones
        // with real season stats worth tracking); a genuine bullpen-day disaster
        // (starter knocked out early, then the named relievers ALSO shelled
        // early) can burn through all 3 well before the 7th-inning blowout mercy
        // rule above would ever fire, with no arm left to hand off to. Once every
        // named relief arm is either already substituted out or would need to
        // pitch past a generous "emergency long block" ceiling (12 outs / 4 IP -
        // rare in real life but not absurd), there is no realistic NAMED arm left:
        // real teams would by now be into an unnamed 4th/5th/6th reliever (not
        // modeled individually here) or, in the genuine extreme, a position
        // player - same fallback as the blowout rule, triggered by workload
        // instead of score margin. This bounds the worst case at roughly 4-5 IP
        // for any single relief appearance, matching the rare real historic
        // long-relief outing, not an unbounded one.
        var EMERGENCY_ARM_CEILING = 12;
        var relievers = side.pitchers.filter(function (p) { return p.role === 'CL' || p.role === 'SU' || p.role === 'RP' || p.role === 'BULK'; });
        // The depth arm's next inning is a full one: from 11 outs it would end at
        // 14, past any one-role relief outing, so he is spent at 11.
        function emergencySpent(p) { return armOutsThisGame(p) >= (workloadV2() && p === side.depthArm ? 11 : EMERGENCY_ARM_CEILING); }
        var allSpent = relievers.length > 0 && relievers.every(function (p) { return p.removed || emergencySpent(p); });
        if (allSpent) {
            // EMERGENCY_DEPTH_ARM_20260727: only 3 relief arms are ever named (the
            // ones with real season stats worth tracking - see evRelieverArms), so
            // "all 3 spent" was going straight to a position player, which measured
            // 5.1-8.2% of team-games (real MLB ~4%) even in an average, non-stress
            // profile - a real, live calibration gap, not just a stress-test
            // footnote. A real team has a 4th/5th/6th reliever before it ever
              // resorts to a position player; this is that arm, generic/replacement
            // level (evStaffVector's own team-quality pen vector, same generator
            // the fail-open synthetic bullpen already uses), created ONCE per game
            // as a genuine last-resort tier between the named bullpen and a
            // position player - not added to the normal rotation/ordered pocket
            // sequence, so it cannot touch normal-game or extra-innings bullpen
            // calibration (a 4th NAMED arm in the normal rotation was tried and
            // reverted June 28 2026 for exactly that reason - see evRelieverArms).
            // Subject to the same RP out cap, so it cannot itself pitch an
            // unrealistic outing; once it's ALSO spent, allSpent re-evaluates true
            // (its role is 'RP', included in `relievers` above) and the position
            // player fallback below still applies.
            evDepthArm(side);
            // DEPTH_ARM_CEILING_20261030: the depth arm is held to the same
            // emergency ceiling as everyone else (a 14-inning stress game had him
            // at 14 outs / 88 pitches); past it a position player takes the ball.
            if (side.depthArm && armUnderCap(side.depthArm) && !emergencySpent(side.depthArm)) { side.minArmIdx = side.depthArmIdx; return side.depthArm; }
            if (workloadV2() && side.posPitcher && side.posPitcher.removed) side.posPitcher = null;
            if (!side.posPitcher) {
                var pp2 = evMakePositionPitcher(side);
                if (pp2) { side.pitchers.push(pp2); side.posPitcherIdx = side.pitchers.length - 1; side.posPitcher = pp2; }
            }
            if (side.posPitcher) { side.minArmIdx = side.posPitcherIdx; return side.posPitcher; }
        }
        var chosen = evActivePitcher(side, outsRecorded, extraInnings, defRuns, oppRuns, oppHand);
        // The arm who actually finished the last half (a mid-inning change moves
        // it past the one evDefPitcher chose), recorded by evPlayHalf.
        var onMound = workloadV2() ? (side._halfEndPitcher || side._activePitcher) : side._activePitcher;
        var changeReason = null;
        if (workloadV2() && chosen) {
            var lead = defRuns - oppRuns;
            // CLOSER_ENTRY_20261023 at an inning boundary: a closer who is not
            // already in the game is not brought in before his time. Go to an
            // unused rested arm instead, then the depth arm.
            if (chosen !== onMound && chosen.role === 'CL' && !closerEntryOk(side, outsRecorded, lead, false)) {
                var alt = evUnusedReliefArm(side, true) || evDepthArm(side);
                if (alt && armUnderCap(alt)) chosen = alt;
            }
            // Whatever the schedule picked, including the man already out there,
            // never send out an arm past his limits when a fresh one exists (the
            // depth arms are the rest of the active staff).
            if (evIsReliefArm(chosen) && !armUnderCap(chosen)) {
                var alt2 = evUnusedReliefArm(side, !closerEntryOk(side, outsRecorded, lead, false)) || evDepthArm(side);
                if (alt2 && alt2 !== chosen && armUnderCap(alt2)) chosen = alt2;
            }
            // RELIEF_SECOND_INNING_20261101: the bridge schedule gave every arm
            // after the first reliever exactly one inning. Real 2025 relievers
            // (second man out of the pen or later) who started an inning and
            // finished it went back out for another 22-28% of the time (statsapi
            // play-by-play, 700 games); the engine's schedule sent them out 10-14%,
            // so it used more arms for shorter outings (reliever outs 3.38 vs real
            // 3.47; outings of 4-6 outs 14.7% vs 20.3% for the second reliever).
            // Before the 9th, a setup or middle man in his first inning, under his
            // out and pitch limits (the inning headroom rule still applies), keeps
            // the ball for one more inning with probability RELIEF_SECOND_INNING_P.
            if (onMound && chosen !== onMound && side._rng && outsRecorded <= 21 && onMound === side._activePitcher
                && (onMound.role === 'RP' || onMound.role === 'SU') && !onMound.removed && armOutsThisGame(onMound) === 3 && armUnderCap(onMound)
                && side.pitchers.some(function (q) { return q !== onMound && q.role !== 'SP' && ((q.acc && q.acc.bf) || 0) > 0; })
                && side._rng() < RELIEF_SECOND_INNING_P) chosen = onMound;
            if (onMound && chosen !== onMound) changeReason = evBoundaryChangeReason(side, onMound, outsRecorded);
        }
        // ARM_REMOVAL_TRACKING_20260725: the moment a half-inning boundary hands
        // off to a DIFFERENT arm than last time, the previous arm has left the
        // game for good (real baseball: no pitcher re-enters once replaced). This
        // is what freshestArm's !p.removed check relies on to never recall an
        // already-pulled reliever, on top of the injury/ejection and mid-inning-
        // change paths (elsewhere) which mark the same flag for those exits.
        if (side._activePitcher && side._activePitcher !== chosen && armOutsThisGame(side._activePitcher) > 0) {
            side._activePitcher.removed = true;
        }
        // REENTRY_FIX_20261023: the arm who came in mid-inning and finished the
        // half was never marked, so a later scheduling pass could send him out
        // again after another pitcher had worked in between.
        if (workloadV2() && onMound && onMound !== chosen && armOutsThisGame(onMound) + ((onMound.acc && onMound.acc.bf) || 0) > 0) {
            onMound.removed = true;
            if (changeReason && !onMound._exitReason) onMound._exitReason = changeReason;
        }
        if (workloadV2() && chosen !== onMound && changeReason) side._boundaryChangeReason = changeReason;
        else if (workloadV2()) side._boundaryChangeReason = null;
        side._activePitcher = chosen;
        // HOLD_TRACKING_20260725: the run margin (own runs - opponent runs) the
        // moment this arm FIRST takes the mound this game - pitcherDecisions uses
        // it to credit a hold (entered a 1-3 run save situation, recorded an out,
        // didn't personally allow enough runs to erase the lead he inherited).
        // Captured once per appearance (not overwritten on repeat half-inning
        // calls for the same still-active arm).
        if (chosen._enterMargin === undefined) chosen._enterMargin = defRuns - oppRuns; if (chosen._longSet === undefined && chosen.role !== 'SP') { chosen._longSet = true; chosen._long = chosen.role === 'RP' && !side.postseason && outsRecorded < LONG_RELIEF_BEFORE_OUTS; }
        // MOP_UP_EFFECTIVENESS_20260727: a team already trailing by a lot from the
        // 6th inning on has conceded the game - the manager stops using trusted
        // bullpen arms at full effort/quality and rides out whoever is left. Real
        // blowouts compound this way (the losing bullpen keeps giving up runs
        // once the game is in hand); this engine's arms otherwise pitch at full,
        // uniform effectiveness regardless of score, which was suppressing the
        // blowout tail even though average scoring correctly widens with team
        // quality (see calibration notes for the diagnosis). Recomputed fresh on
        // every call (score changes inning to inning), not cached on the arm.
        chosen._mopUp = inn >= 4 && (oppRuns - defRuns) >= 4;
        return chosen;
    }
    function evSimGame(awaySide, homeSide, random, logSink, simWeather, bbRandom) {
        nrCur = awaySide.rates || null;
        try { return evPlayGame(awaySide, homeSide, random, logSink, simWeather, bbRandom); } finally { nrCur = null; }
    }
    function evPlayGame(awaySide, homeSide, random, logSink, simWeather, bbRandom) {
        // BATTED_BALL_20260827: its own stream, so adding the layer does not shift
        // the plate-appearance sequence and a before/after run stays paired.
        awaySide.bbRandom = bbRandom || null;
        homeSide.bbRandom = bbRandom || null;
        [awaySide, homeSide].forEach(function (s) {
            // Restore the pitcher staff to its real arms (drop any blowout position
            // player appended in a prior sampled game) so resampling never accumulates.
            if (s._baseArms === undefined) s._baseArms = s.pitchers.length;
            else if (s.pitchers.length > s._baseArms) s.pitchers.length = s._baseArms;
            s.posPitcher = null; s.posPitcherIdx = -1; s.depthArm = null; s.depthArmIdx = -1; s._activePitcher = null; s._reserveNext = 0; s._genericDepthMade = false;
            s.idx = 0; s.lob = 0; s.sb = 0; s.cs = 0; s.minArmIdx = 0; s.midChanges = 0; s.ibb = 0;
            // Event-sourced situational trackers (reset per game).
            s.gidp = 0; s.sf = 0; s.sacBunts = 0; s.hbp = 0; s.rispAb = 0; s.rispHits = 0; s.twoOutRbi = 0;
            s.lisp2out = 0; s.pickoffs = 0; s.ofAssists = 0; s.dpTurned = 0; s._lastPitcher = null; s.gameErrors = 0;
            s.wp = 0; s.pb = 0; s.bk = 0; s.ci = 0;
            // TMR_ROSTER_STATE_20260723: reset the in-game roster state. lineupSlots[k]
            // is the ordered history of who has occupied batting slot k (starter first).
            // These are cheap no-ops for synthetic teams (empty bench) and are only
            // mutated when a game is being event-logged.
            // Restore the ORIGINAL starting nine before each game. Substitutions in a
            // prior displayed game replaced lineup[slot] with bench players; without
            // this the lineup (and usedPids) would carry those subs into the next game.
            if (!s._starters) s._starters = s.lineup.slice();
            else s.lineup = s._starters.slice();
            s.lineupSlots = s.lineup.map(function (b) { b.isBench = false; b.injuryPenalty = 0; return [b]; });
            s.bench = (s.benchPool || []).slice();
            s.bench.forEach(function (b) { b.acc = evNewBat(); b.injuryPenalty = 0; });
            s.removedPids = {};
            s.usedPids = {};
            s.lineup.forEach(function (b) { if (b.pid) s.usedPids[b.pid] = true; });
            s.injuries = [];
            s.ejections = [];
            s.managerEjected = false;
            s.subCount = 0;
            // Per-game starter length: symmetric +/-8 out sample around the starter's
            // real per-start mean (mean-preserving). Pitching changes happen at inning
            // boundaries, so realized outings quantize to whole innings (4-8 IP range,
            // like real starters); bullpen share stays anchored on average.
            // STARTER_IP_VARIANCE_20260628: triangular (mean of two uniforms) so per-game
            // length clusters near the starter's real average (real start IP SD ~1.5),
            // instead of the old flat +/-8-out swing that produced too many 3-IP and
            // 8-IP outings. Mean-preserving; floor lifted off 8 so quick hooks stay rare.
            // COMPLETE_GAME_CEILING_FIX_20260727: the old 24-out (8 IP) cap made a
            // true 9-inning complete game (27 outs) mathematically impossible
            // regardless of how dominant a start was - measured CG% sat at
            // 0.03-0.06% vs the real ~0.4% target, an 8x-plus shortfall, not noise.
            // Raised to 27 so a genuinely efficient outing can reach one in the
            // extreme tail of the distribution (still needs a high real starterOuts
            // base AND a max-positive variance roll) - the mean is unaffected, only
            // the previously-unreachable top of the range.
            // COMPLETE_GAME_TAIL_FIX_20260727: raising the ceiling alone measured
            // ZERO change to CG% - root cause is that the triangular variance term
            // is a BOUNDED distribution (hard support on [-6,+6]), so any starter
            // whose real per-start baseline is below ~21 outs can never reach 27
            // regardless of the ceiling, even though real complete games are mostly
            // driven by a rare "dealing" day (low pitch count), not a high seasonal
            // average - the modern-MLB real per-start average is nowhere near 21
            // outs even for aces. A separate, rare (~1.2% of starts) exceptional-
            // outing bonus models that "hot hand" tail event directly, independent
            // of the starter's normal baseline, matching how real complete games
            // actually happen.
            var dealingBonus = random() < 0.019 ? (4 + Math.floor(random() * 5)) : 0;
            // STARTER_LEN_FROM_STARTS_20261101: the 9-out floor lifted a detected
            // opener's 3-8 out plan to three innings; an opener keeps his own range
            // (half the swing: real opener outings 1-15 outs around a 5-7 mean).
            var openerPlan = workloadV2() && s.isOpener;
            s.starterOutsGame = openerPlan
                ? clamp(s.starterOuts + Math.round((random() + random() - 1) * 3) + dealingBonus, 3, 27)
                : clamp(s.starterOuts + Math.round((random() + random() - 1) * 6) + dealingBonus, 9, 27);
            s.lineup.forEach(function (b) { b.acc = evNewBat(); });
            s.pitchers.forEach(function (p) {
                p.acc = evNewPit(); p.removed = false; p._appearSeq = undefined; p._enterMargin = undefined; p._longSet = undefined; p._long = false;
                // APPEARANCE_SNAPSHOT_RESET_20261023: these appearance snapshots
                // were never cleared between games. The same side objects play the
                // win-probability sample and then the displayed game, so the
                // displayed game's hit and run hooks were measured against a stale
                // snapshot from an earlier sampled game.
                if (workloadV2()) { p._apptStartHits = undefined; p._apptStartRuns = undefined; p._apptStartBf = undefined; p._exitReason = undefined; p._entryReason = undefined; }
            });
            // NO_HITTER_CALIBRATION_20260727: the same rare "dealing" day that
            // extends a starter's expected length also needs to suppress what he
            // allows, or a no-hitter is nearly impossible even on a day he goes the
            // distance (27 independent PAs each need to avoid a hit - an AVERAGE
            // day's per-PA hit rate makes that vanishingly rare regardless of
            // outing length). One flag drives both effects together, matching how
            // a real "he's got it today" start actually presents.
            if (s.pitchers[0]) s.pitchers[0]._dealing = dealingBonus > 0;
            // STARTER_EFFECTIVENESS_20261023: the plan, kept so an extension is
            // bounded against it, and whether tonight's manager rides a starter
            // who is dealing (see evActivePitcher). Fitted to real boxscores: a
            // dominant start (12+ outs, 1 ER or fewer, 3 hits or fewer) was still
            // lifted before six innings under 80 pitches in 20% of 2025 regular
            // season starts and 31% of 2022-2025 postseason starts. October's
            // stricter "cruising" test (evStarterCruising) carries most of that
            // difference; the ride rates below land the simulated figures at 18%
            // and 27% on the reported Rays-Brewers matchup.
            s._spPlanOuts = s.starterOutsGame; s._spExtended = 0;
            s._spRide = workloadV2() ? random() < (s.postseason ? 0.60 : 0.62) : false; s._posWilling = workloadV2() ? random() < POS_WILLING : true;
            s._halfEndPitcher = null;
            s._rng = workloadV2() ? random : null;
        });
        var aRuns = 0, hRuns = 0, aErr = 0, hErr = 0, aInn = [], hInn = [], walkOff = false;
        // WEATHER_DELAY_20260726: at most one delay per game, and only within
        // regulation (halves 1-17, i.e. up through the scheduled top of the 9th -
        // always played regardless of score, so this target is always reachable).
        // Only rain conditions carry a nonzero delayChance (see SIM_WEATHER_CONDITIONS).
        // Extra innings are intentionally out of scope for a weather delay: a delay
        // that would matter has, by construction, already been resolved (resume,
        // suspend, or official) before extras could ever begin.
        var weatherDelay = null;
        var halvesPlayed = 0;
        var delayHalfTarget = (simWeather && simWeather.delayChance > 0 && random() < simWeather.delayChance) ? (1 + Math.floor(random() * 17)) : -1;
        // PREGAME_DELAY_20260726: independent of the mid-game mechanic above - a
        // delay to first pitch has no game-state to disrupt (nothing has been
        // played yet), so it is purely informational: a duration and a status
        // note, never a forced pitching change or a suspension. Rolled at half
        // the mid-game rate (a real rainout risk shows up as ONE delay far more
        // often than two in the same game, not zero).
        var pregameDelay = (simWeather && simWeather.delayChance > 0 && random() < simWeather.delayChance * 0.5) ? { durationMinutes: 10 + Math.floor(random() * 36) } : null;
        function resolveWeatherDelay(halvesNow, awayRunsNow, homeRunsNow) {
            var inningNumber = Math.ceil(halvesNow / 2);
            var topJustCompleted = (halvesNow % 2 === 1);
            // Official/regulation game: 5 full innings played, OR the visiting team
            // has completed the top of the 5th (or later) with the home team ahead
            // (home does not need to bat again to preserve a lead it already has).
            // A tie is never official regardless of inning - MLB does not end games
            // in a tie; a tied stoppage is always a suspension, not a final.
            var official = inningNumber >= 5 && (!topJustCompleted || homeRunsNow > awayRunsNow) && homeRunsNow !== awayRunsNow;
            var isHeavy = simWeather.key === 'heavy-rain';
            var duration = isHeavy ? (20 + Math.floor(random() * 101)) : (10 + Math.floor(random() * 51));
            var band = duration >= 60 ? 'long' : (duration >= 30 ? 'medium' : 'short');
            var result = {
                weather: simWeather.key, inning: inningNumber, half: topJustCompleted ? 'top' : 'bottom',
                durationMinutes: duration, band: band, officialAtStoppage: official,
                pitcherChanges: [], outcome: 'resume'
            };
            // PITCHER_REMOVAL_RISK_20260726: a medium-or-longer stoppage carries a real
            // (bounded, coin-flip-ish) chance either side's arm doesn't return - reuses
            // the existing .removed flag, which evActivePitcher/armUnderCap already
            // treat as "never eligible again", so the next half-inning naturally hands
            // off to the next arm in the SAME rotation logic every other pitching
            // change already goes through. No new pitcher-selection code needed.
            if (band === 'medium' || band === 'long') {
                [awaySide, homeSide].forEach(function (side) {
                    var p = side._activePitcher;
                    if (p && !p.removed && random() < 0.5) {
                        p.removed = true;
                        result.pitcherChanges.push({ team: side.team && side.team.abbreviation, pitcher: p.name });
                    }
                });
            }
            if (band === 'long') result.outcome = official ? 'official' : 'suspended';
            return result;
        }
        // Defensive stats (double plays turned, outfield assists) credit the side in
        // the field for that half.
        // logSink accepts the legacy scoring array or { scoring, el } where `el` is
        // the authoritative structured event log (elNewLog).
        var sinkScoring = Array.isArray(logSink) ? logSink : (logSink && logSink.scoring) || null;
        var sinkEl = (logSink && !Array.isArray(logSink) && logSink.el) || null;
        function half(batSide, defSide, pitcher, endLead, inning, halfLabel, placeRunner) {
            var isHomeBat = batSide === homeSide;
            var log = (sinkScoring || sinkEl) ? {
                events: sinkScoring || [], el: sinkEl,
                inning: inning, half: halfLabel,
                teamAbbr: (batSide.team && batSide.team.abbreviation) || '',
                defAbbr: (defSide.team && defSide.team.abbreviation) || '',
                battingTeam: isHomeBat ? 'home' : 'away',
                runsBefore: isHomeBat ? hRuns : aRuns,
                oppScore: isHomeBat ? aRuns : hRuns
            } : null;
            if (sinkEl) {
                elPush(sinkEl, {
                    eventType: EL_TYPES.INNING_START, inning: inning, half: halfLabel,
                    battingTeam: log.battingTeam, fieldingTeam: isHomeBat ? 'away' : 'home',
                    battingTeamAbbr: log.teamAbbr, fieldingTeamAbbr: log.defAbbr,
                    pitcherId: pitcher ? pitcher.name : null,
                    baseStateBefore: [null, null, null], baseStateAfter: [null, null, null],
                    outsBefore: 0, outsAfter: 0,
                    scoreBefore: { away: aRuns, home: hRuns }, scoreAfter: { away: aRuns, home: hRuns },
                    result: { code: 'INNING_START', detail: (halfLabel === 'bottom' ? 'Bottom' : 'Top') + ' ' + inning + ' — ' + (pitcher ? pitcher.name + ' pitching' : '') },
                    runsScored: [], rbi: 0
                });
            }
            if (sinkEl && defSide._lastPitcher && defSide._lastPitcher !== pitcher) {
                elPush(sinkEl, {
                    eventType: EL_TYPES.SUB, inning: inning, half: halfLabel,
                    battingTeam: log.battingTeam, fieldingTeam: isHomeBat ? 'away' : 'home',
                    battingTeamAbbr: log.teamAbbr, fieldingTeamAbbr: log.defAbbr,
                    pitcherId: pitcher ? pitcher.name : null,
                    baseStateBefore: [null, null, null], baseStateAfter: [null, null, null],
                    outsBefore: 0, outsAfter: 0,
                    scoreBefore: { away: aRuns, home: hRuns }, scoreAfter: { away: aRuns, home: hRuns },
                    substitutionData: { out: defSide._lastPitcher.name, in: pitcher.name, role: 'P', reason: (workloadV2() && defSide._boundaryChangeReason) || 'pitching change', inheritedRunners: 0, midInning: false },
                    result: { code: 'PITCHING_CHANGE', detail: 'Pitching Change: ' + pitcher.name + ' replaces ' + defSide._lastPitcher.name + ((workloadV2() && defSide._boundaryChangeReason) ? ' (' + defSide._boundaryChangeReason + ')' : '') },
                    runsScored: [], rbi: 0
                });
            }
            // The defending club's lead as the half begins (evPlayHalf subtracts
            // the runs it gives up), so in-inning decisions can read the score.
            defSide._defLeadAtHalf = isHomeBat ? (aRuns - hRuns) : (hRuns - aRuns);
            var r = evPlayHalf(batSide, pitcher, random, endLead, defSide, log, placeRunner);
            defSide.dpTurned += r.gidp; defSide.ofAssists += r.ofAssists;
            // Track the arm that FINISHED the half (mid-inning changes move it on),
            // so the next half only reports a change when one really happened.
            defSide._lastPitcher = (workloadV2() && defSide._halfEndPitcher) || defSide.pitchers.filter(function (p) { return p.acc.outs > 0 || p.acc.bf > 0; }).slice(-1)[0] || pitcher;
            return r;
        }
        // DECISION_RECONSTRUCTION_20260727: apLog/hpLog/marginLog let the win/loss
        // pitcher be derived from when the winning team ACTUALLY took the lead for
        // good, instead of guessing from aggregate outs after the fact (see the
        // derivation below and pitcherDecisions()). Regulation, non-walkoff games
        // only - extra innings and walk-offs already have correct dedicated rules.
        var apLog = {}, hpLog = {}, marginLog = [];
        for (var inn = 0; inn < 9; inn++) {
            var ap = evDefPitcher(homeSide, sumOuts(homeSide), hRuns, aRuns, inn, evNextBatterHand(awaySide));
            apLog[inn + 1] = ap;
            var ra = half(awaySide, homeSide, ap, null, inn + 1, 'top'); aRuns += ra.runs; hErr += ra.errors; aInn.push(ra.runs);
            marginLog.push({ inning: inn + 1, half: 'top', homeMinusAway: hRuns - aRuns });
            halvesPlayed++;
            if (!weatherDelay && halvesPlayed === delayHalfTarget) {
                weatherDelay = resolveWeatherDelay(halvesPlayed, aRuns, hRuns);
                if (weatherDelay.outcome !== 'resume') break;
            }
            if (inn === 8 && hRuns > aRuns) { break; } // home leads, bottom 9 not played
            var hp = evDefPitcher(awaySide, sumOuts(awaySide), aRuns, hRuns, inn, evNextBatterHand(homeSide));
            hpLog[inn + 1] = hp;
            // Bottom 9: walk-off rule applies (half ends when home takes the lead).
            var hBefore = hRuns;
            var rh = half(homeSide, awaySide, hp, inn === 8 ? (aRuns - hRuns) : null, inn + 1, 'bottom');
            hRuns += rh.runs; aErr += rh.errors; hInn.push(rh.runs);
            marginLog.push({ inning: inn + 1, half: 'bottom', homeMinusAway: hRuns - aRuns });
            halvesPlayed++;
            if (!weatherDelay && halvesPlayed === delayHalfTarget) {
                weatherDelay = resolveWeatherDelay(halvesPlayed, aRuns, hRuns);
                if (weatherDelay.outcome !== 'resume') break;
            }
            // A walk-off is the game ENDING on the home team taking the lead in the
            // 9th or later - not any late go-ahead rally.
            if (inn === 8 && hBefore <= aRuns && hRuns > aRuns) walkOff = true;
        }
        // Extra innings: real per-inning tracking, bases empty (current MLB rule -
        // see EXTRA_INNINGS_RULE_REMOVAL_20260727 above), walk-off termination for
        // the home half. Skipped entirely if a weather
        // stoppage already ended the game in regulation (suspended or official).
        // EXTRA_INNINGS_RULE_REMOVAL_20260727: real MLB discontinued the automatic
        // placed-runner-on-2nd rule after the 2022 season - extra innings here are
        // now genuinely bases-empty, same as any other half-inning, matching the
        // current actual rule. The cap is raised from 18 to 30 total innings (21
        // extra frames) because bases-empty extra innings resolve less often per
        // half-inning than with a free runner in scoring position, so a true
        // marathon game (rare, but real MLB history has games past 20 innings)
        // needs more room before hitting a safety ceiling - see the recalibration
        // pass in scripts/validate-mlb-simulator.cjs for how often this cap binds.
        var extra = 9;
        // Regular season only (see EXTRA_INNING_RUNNER_20261023 in evPlayHalf).
        var ghostRunner = workloadV2() && !awaySide.postseason && !homeSide.postseason;
        awaySide.placedRunners = 0; homeSide.placedRunners = 0;
        var stoppedForWeather = !!(weatherDelay && weatherDelay.outcome !== 'resume');
        while (!stoppedForWeather && aRuns === hRuns && extra < 30) {
            // evDefPitcher (not evActivePitcher): extra innings must keep the same
            // blowout position-player-pitching rule the regulation loop uses.
            var ap2 = evDefPitcher(homeSide, sumOuts(homeSide), hRuns, aRuns, extra, evNextBatterHand(awaySide));
            var rae = half(awaySide, homeSide, ap2, null, extra + 1, 'top', ghostRunner);
            aRuns += rae.runs; hErr += rae.errors; aInn.push(rae.runs);
            var hp2 = evDefPitcher(awaySide, sumOuts(awaySide), aRuns, hRuns, extra, evNextBatterHand(homeSide));
            var hBeforeX = hRuns;
            var rhe = half(homeSide, awaySide, hp2, aRuns - hRuns, extra + 1, 'bottom', ghostRunner);
            hRuns += rhe.runs; aErr += rhe.errors; hInn.push(rhe.runs);
            if (hBeforeX <= aRuns && hRuns > aRuns) walkOff = true;
            extra++;
        }
        // WEATHER_DELAY_20260726: a weather-stopped game reports its ACTUAL played
        // innings (aInn/hInn length), not the regulation-loop's `extra` counter,
        // which never advances past 9 when the game was cut short before extras.
        var actualInnings = stoppedForWeather ? Math.max(aInn.length, hInn.length) : extra;
        var gameStatus = weatherDelay && weatherDelay.outcome === 'suspended' ? 'suspended' :
            weatherDelay && weatherDelay.outcome === 'official' ? 'official' : 'final';
        if (sinkEl) {
            var statusCode = gameStatus === 'suspended' ? 'SUSPENDED' : gameStatus === 'official' ? 'OFFICIAL' : 'FINAL';
            var statusDetail = gameStatus === 'suspended' ? 'Suspended' : gameStatus === 'official' ? 'Official (weather-shortened)' : 'Final';
            elPush(sinkEl, {
                eventType: EL_TYPES.GAME_END, inning: actualInnings, half: 'final',
                battingTeam: null, fieldingTeam: null,
                baseStateBefore: [null, null, null], baseStateAfter: [null, null, null],
                outsBefore: 0, outsAfter: 0,
                scoreBefore: { away: aRuns, home: hRuns }, scoreAfter: { away: aRuns, home: hRuns },
                result: { code: statusCode, detail: statusDetail + ': ' + aRuns + '-' + hRuns + (actualInnings !== 9 ? ' (' + actualInnings + ' innings' + (stoppedForWeather ? ', weather' : '') + ')' : '') },
                runsScored: [], rbi: 0
            });
            sinkEl.final = { away: aRuns, home: hRuns, innings: actualInnings, status: gameStatus };
        }
        // DECISION_RECONSTRUCTION_20260727 (continued): only for a clean regulation
        // decision (no walk-off, no extras, no weather stoppage, not tied) - walk
        // marginLog backward from the end and find where the eventual winner's
        // homeMinusAway sign locks in and never flips again. That entry is always a
        // 'bottom' half for a home win (home can only pull ahead batting) or a 'top'
        // half for an away win (away can only pull ahead batting) - see the derivation
        // notes above pitcherDecisions(). The winning pitcher is whichever of the
        // winning team's own arms defends immediately next; the losing pitcher is
        // whoever was on the mound giving up that go-ahead run.
        var derivedWinPitcherName = null, derivedLosePitcherName = null;
        if (!walkOff && !stoppedForWeather && extra === 9 && aRuns !== hRuns && marginLog.length) {
            var homeWonGame = hRuns > aRuns;
            var sign = homeWonGame ? 1 : -1;
            var streakStart = null;
            for (var mi = marginLog.length - 1; mi >= 0; mi--) {
                if (marginLog[mi].homeMinusAway * sign > 0) { streakStart = marginLog[mi]; }
                else break;
            }
            // A DERIVED NAME MUST BELONG TO A MAN WHO TOOK THE MOUND.
            //
            // The logs below record which arm was scheduled to defend a given
            // half, and a scheduled arm is not always an arm that pitched: a
            // half that never happened because the home side already led, a
            // frame that ended on a caught stealing before he faced anybody.
            // Indexing them blind credited a decision to a pitcher with no line
            // in the box score. Measured over 1,200 seeded games: four such
            // games, one winning pitcher and three losing ones, each of them a
            // name the reader could not find in the pitching table.
            //
            // So a derived name is only used if that arm actually worked. When
            // he did not, the name stays null and pitcherDecisions falls back to
            // the rules-based path it uses for every walk-off and extra-inning
            // game, which reads the rows themselves and therefore cannot name
            // somebody who is not in them.
            var worked = function (arm) {
                if (!arm || !arm.name) return false;
                var acc = arm.acc;
                return !!(acc && ((acc.bf || 0) > 0 || (acc.outs || 0) > 0
                    || (acc.h || 0) > 0 || (acc.bb || 0) > 0));
            };
            // The nearest arm in the same team's log who actually worked, searched
            // outward from the indexed half. Nulling instead was tried and it
            // trades one wrong answer for another: the decision then has no name
            // at all in a game that plainly had a winner, which is a worse box
            // score than naming the man who was on the mound a half either side.
            var nearestWorked = function (log, idx) {
                if (worked(log[idx])) return log[idx].name;
                for (var step = 1; step <= 12; step++) {
                    if (idx - step >= 0 && worked(log[idx - step])) return log[idx - step].name;
                    if (worked(log[idx + step])) return log[idx + step].name;
                }
                return null;
            };
            if (streakStart && homeWonGame && streakStart.half === 'bottom') {
                derivedWinPitcherName = nearestWorked(apLog, streakStart.inning + 1);
                derivedLosePitcherName = nearestWorked(hpLog, streakStart.inning);
            } else if (streakStart && !homeWonGame && streakStart.half === 'top') {
                derivedWinPitcherName = nearestWorked(hpLog, streakStart.inning);
                derivedLosePitcherName = nearestWorked(apLog, streakStart.inning);
            }
        }
        // DECISIONS_FROM_EVENTS_20261031: the half-inning logs above credited the
        // win to the winning club's NEXT pitcher (apLog[i + 1] for a home lead in
        // the bottom of the i-th, hpLog[i] for a road lead in the top of the i-th),
        // not the pitcher of record when the lead was taken (Official Scoring Rule
        // 9.17(a)). Replaying 750 seeded box scores against the rule: the W was on
        // the wrong man in 33% of regulation decisions and 67% of extra-inning
        // ones (extras fell back to "second to last arm"). The event log already
        // carries what the rule needs: who faced each batter, and the pitcher
        // charged with every run. The W is the winning club's last pitcher to face
        // a batter before the go-ahead run that was never relinquished (its
        // starter if it had not pitched yet); the L is the pitcher charged with
        // that run. Regular-season, extras and walk-offs alike; no random draws,
        // so every other number in the game is unchanged. The 5-inning starter
        // rule stays in pitcherDecisions.
        if (workloadV2() && sinkEl && gameStatus !== 'suspended' && aRuns !== hRuns) {
            var evDec = evDecisionsFromEvents(sinkEl.events, aRuns > hRuns ? 'away' : 'home',
                { away: awaySide.pitchers[0] && awaySide.pitchers[0].name, home: homeSide.pitchers[0] && homeSide.pitchers[0].name });
            if (evDec) { derivedWinPitcherName = evDec.win; derivedLosePitcherName = evDec.lose; }
        }
        return { aRuns: aRuns, hRuns: hRuns, aInn: aInn, hInn: hInn, aErr: aErr, hErr: hErr, aPlaced: awaySide.placedRunners || 0, hPlaced: homeSide.placedRunners || 0, extra: actualInnings, walkOff: walkOff, weatherDelay: weatherDelay, gameStatus: gameStatus, pregameDelay: pregameDelay, derivedWinPitcherName: derivedWinPitcherName, derivedLosePitcherName: derivedLosePitcherName };
    }
    // DECISIONS_FROM_EVENTS_20261031 (see evSimGame). Returns { win, lose } pitcher
    // names, or null when the log cannot answer (no go-ahead run found).
    function evDecisionsFromEvents(events, winSide, starters) {
        if (!Array.isArray(events) || !events.length) return null;
        var last = { away: null, home: null }, win = null, lose = null;
        for (var i = 0; i < events.length; i++) {
            var e = events[i];
            if (!e) continue;
            if (e.eventType === 'PA' && e.fieldingTeam && e.pitcherId) last[e.fieldingTeam] = e.pitcherId;
            var sb = e.scoreBefore, sa = e.scoreAfter;
            if (!sb || !sa) continue;
            var lb = winSide === 'away' ? sb.away - sb.home : sb.home - sb.away;
            var la = winSide === 'away' ? sa.away - sa.home : sa.home - sa.away;
            if (lb <= 0 && la > 0) {
                win = last[winSide] || (starters && starters[winSide]) || null;
                // The go-ahead run is run number (1 - lb) of this play.
                var runs = Array.isArray(e.runsScored) ? e.runsScored : [];
                var goAhead = runs[Math.max(0, 1 - lb - 1)] || null;
                lose = (goAhead && goAhead.chargedPitcherId) || e.pitcherId || null;
            }
        }
        return win && lose ? { win: win, lose: lose } : null;
    }
    function sumOuts(side) { return side.pitchers.reduce(function (t, p) { return t + p.acc.outs; }, 0); }

    function buildBoxScore(away, home, awayPitcher, homePitcher, awayRuns, homeRuns, awayWin, homeWin, seedSalt, allowUpset, rosterContext, eventInputs, simWeather) {
        // REPRODUCIBLE_SEED_20260826: honour the seed we are already given.
        //
        // seedSalt has been threaded through this function since the box score was
        // written, and was then ignored: the line here read `var random =
        // Math.random`, so two simulations of the same matchup with the same seed
        // produced different games. That makes a shared or saved result
        // impossible to reproduce -- the page can link to a box score that will
        // never come back the same way.
        //
        // seededHash and seededRandom (mulberry32) were already defined above and
        // unused by this path. With a seed we use them; without one we keep
        // Math.random, so the callers that deliberately want a fresh draw each
        // time are unchanged.
        var random = seedSalt === undefined || seedSalt === null || seedSalt === ''
            ? Math.random
            : seededRandom(seededHash(seedSalt));
        var inputs = eventInputs || buildEventInputs(away, home, awayPitcher, homePitcher, awayRuns, homeRuns, rosterContext, simWeather);
        var bbRandom = seedSalt === undefined || seedSalt === null || seedSalt === ''
            ? Math.random
            : seededRandom(seededHash('bb|' + seedSalt));
        var built = assembleEventBoxScore(inputs, away, home, awayPitcher, homePitcher, random, simWeather, bbRandom);
        // THE SEED THIS GAME WAS PLAYED WITH, CARRIED OUT ON THE BOX.
        //
        // It was not, and the replay harness found the consequence at once:
        // every archived MLB run came back NOT_REPRODUCIBLE for want of a seed,
        // while the engine itself reproduces a seed identically in a fresh
        // interpreter. The blocker was never that the engine runs in a browser
        // -- it was that the one input needed to run it again was not recorded.
        if (built) {
            built.seedSalt = (seedSalt === undefined || seedSalt === null || seedSalt === '')
                ? null : String(seedSalt);
            // the daily rate table this game was played with, null when none was used
            built.rateTable = inputs.awaySide.rates && inputs.awaySide.rates.through || null;
            // and the day it was played on: a starter's days of rest are counted from it
            built.rateDay = inputs.awaySide.rates && inputs.awaySide.rates.day || null;
        }
        return built;
    }
    function buildEventInputs(away, home, awayPitcher, homePitcher, awayRuns, homeRuns, rosterContext, simWeather, postseasonOpts) {
        // SIM_WEATHER_20260726: HR/carry factor folds into the same parkHr channel
        // every plate appearance already applies (evApplyParkHr at PA-resolution
        // time), so no new per-PA call site is needed for this effect. Clamped as a
        // safety net; SIM_WEATHER_CONDITIONS values are already far inside this range.
        var parkHrHand = parkHrFactorsFor(home);
        var weatherHr = (simWeather && simWeather.hr) || 1;
        var parkHr = clamp(parkHrHand.all * weatherHr, 0.5, 2.0); // both clubs hit in the home park
        // The same weather multiplier on each side, so the split stays a park
        // effect and does not quietly become a weather effect.
        var parkHrByHand = {
            L: clamp(parkHrHand.L * weatherHr, 0.5, 2.0),
            R: clamp(parkHrHand.R * weatherHr, 0.5, 2.0),
        };
        var rates = ratesForMatchup(away, home, awayPitcher, homePitcher, postseasonOpts), awaySide, homeSide;
        nrCur = rates;
        try {
            awaySide = evBuildSide(away, homePitcher, awayPitcher, awayRuns, rosterContext && rosterContext.away, parkHr, simWeather, parkHrByHand, postseasonOpts || null);
            homeSide = evBuildSide(home, awayPitcher, homePitcher, homeRuns, rosterContext && rosterContext.home, parkHr, simWeather, parkHrByHand, postseasonOpts || null);
        } finally { nrCur = null; }
        awaySide.rates = rates; homeSide.rates = rates;
        return { awaySide: awaySide, homeSide: homeSide };
    }
    // PROJECTED_BOX_20261207: adds one finished game to the running averages behind
    // the projected box score. Reads the accumulators the engine already kept and
    // draws nothing, so the probabilities and every seeded game are unchanged.
    // MLB_BOX_NOTES_20261209: the extra keys feed the box score notes (2B, 3B, SB, LOB,
    // pitches-strikes, groundouts-flyouts, inherited runners). Read only, like the rest.
    var AVG_BAT = ['ab', 'r', 'h', 'hr', 'rbi', 'bb', 'so', 'b2', 'b3', 'sb', 'cs', 'sf', 'hbp', 'gidp', 'lob'];
    var AVG_PIT = ['outs', 'h', 'r', 'er', 'bb', 'so', 'hr', 'bf', 'pitches', 'strikes', 'gb', 'fb', 'ir', 'irs', 'wp', 'hbp'];
    var AVG_SIDE = ['teamLob', 'rispAb', 'rispHits', 'dp'];
    // MLB_PROPS_20261226: how often each count came up in the same simulated games, so a
    // chance such as "1+ hit" is counted from plate appearances, never guessed from an average.
    // Reads the finished game only and draws no random numbers.
    var DIST_BAT = ['h', 'tb', 'hr', 'rbi', 'r', 'sb', 'bb', 'so'], DIST_PIT = ['so', 'outs', 'er', 'h', 'bb'];
    function distAdd(row, acc, keys) {
        var d = row.dist || (row.dist = {});
        keys.forEach(function (k) {
            var v = k === 'tb' ? (acc.h || 0) + (acc.b2 || 0) + 2 * (acc.b3 || 0) + 3 * (acc.hr || 0) : (acc[k] || 0), c = d[k] || (d[k] = []);
            while (c.length <= v) c.push(0);
            c[v]++;
        });
    }
    // Share of simulated games with at least `need`.
    function distAtLeast(row, key, need) {
        var c = row && row.dist && row.dist[key], all = 0, hit = 0;
        if (!c) return null;
        c.forEach(function (n, v) { all += n; if (v >= need) hit += n; });
        return all ? hit / all : null;
    }
    function averagesAdd(sums, side, inn) {
        function add(row, acc, keys) { keys.forEach(function (k) { row[k] = (row[k] || 0) + Number(acc[k] || 0); }); }
        (side.lineupSlots || []).forEach(function (men, slot) {
            var first = men[0];
            if (!sums.batters[slot]) {
                sums.batters[slot] = { slot: slot, name: first.name, playerName: first.playerName, rawPos: first.rawPos,
                    mlbId: (/^id(\d+)$/.exec(String(first.pid || '')) || [null, null])[1] };
            }
            add(sums.batters[slot], first.acc, AVG_BAT);
            distAdd(sums.batters[slot], first.acc, DIST_BAT);
            men.forEach(function (b) { add(sums.team, b.acc, AVG_BAT); });
        });
        side.pitchers.forEach(function (p, i) {
            if (i === 0 && !sums.starter.name) sums.starter.name = p.name;
            add(i === 0 ? sums.starter : sums.bullpen, p.acc, AVG_PIT);
            if (i === 0) distAdd(sums.starter, p.acc, DIST_PIT);
            add(sums.staff, p.acc, AVG_PIT);
        });
        sums.team.e = (sums.team.e || 0) + Number(side.gameErrors || 0);
        sums.team.teamLob = (sums.team.teamLob || 0) + Number(side.lob || 0);
        sums.team.rispAb = (sums.team.rispAb || 0) + Number(side.rispAb || 0);
        sums.team.rispHits = (sums.team.rispHits || 0) + Number(side.rispHits || 0);
        sums.team.dp = (sums.team.dp || 0) + Number(side.dpTurned || 0);
        for (var k = 0; k < 9; k++) sums.inn[k] = (sums.inn[k] || 0) + Number((inn && inn[k]) || 0);
    }
    function averagesNew() { return { batters: [], team: {}, starter: {}, bullpen: { name: 'Bullpen' }, staff: { name: 'Team' }, inn: [] }; }
    function averagesDone(sums, games) {
        function mean(row, keys) { keys.forEach(function (k) { row[k] = Math.round((row[k] || 0) / games * 100) / 100; }); return row; }
        return {
            batters: sums.batters.map(function (b) { return mean(b, AVG_BAT); }).filter(function (b) { return b.name; }),
            team: mean(sums.team, AVG_BAT.concat('e', AVG_SIDE)),
            innings: sums.inn.map(function (v) { return Math.round(v / games * 1000) / 1000; }),
            pitchers: [mean(sums.starter, AVG_PIT), mean(sums.bullpen, AVG_PIT)].filter(function (p) { return p.name; }),
            staff: mean(sums.staff, AVG_PIT)
        };
    }
    // SIM_LAB_20261226: the What-If Lab's reader for MLB. It copies the margin, total and player
    // lines of every game the win probability already plays. It reads finished games only and
    // draws no random numbers, so a run with the lab watching is the same run.
    // labNeutral is only ever true inside labScenario, for the length of one call.
    var labNeutral = false, labLast = null;
    var LAB_BAT = ['h', 'hr', 'tb', 'rbi', 'r', 'so'], LAB_PIT = ['so', 'outs', 'er'];
    function labTap() {
        var margin = [], total = [], rows = {}, order = [];
        function put(side, man, keys, pitcher, game) {
            var id = (/^id(\d+)$/.exec(String(man.pid || '')) || [null, null])[1];
            var name = String(man.playerName || man.name || '').replace(/\s*\([^)]*\)\s*$/, '');
            if (!name) return;
            var key = side + ':' + (pitcher ? 'p' : '') + (id || normalizeName(name)), row = rows[key];
            if (!row) {
                row = rows[key] = { key: key, id: id || name, side: side, name: name, pos: pitcher ? 'SP' : (man.rawPos || ''), stats: {} };
                keys.forEach(function (k) { row.stats[k === 'so' && pitcher ? 'ks' : k] = []; });
                order.push(key);
            }
            var a = man.acc;
            keys.forEach(function (k) {
                row.stats[k === 'so' && pitcher ? 'ks' : k][game] = k === 'tb'
                    ? (a.h || 0) + (a.b2 || 0) + 2 * (a.b3 || 0) + 3 * (a.hr || 0) : (a[k] || 0);
            });
        }
        return {
            add: function (g, awaySide, homeSide) {
                var n = margin.length;
                margin.push(g.hRuns - g.aRuns); total.push(g.hRuns + g.aRuns);
                [['away', awaySide], ['home', homeSide]].forEach(function (pair) {
                    (pair[1].lineupSlots || []).forEach(function (men) { put(pair[0], men[0], LAB_BAT, false, n); });
                    if (pair[1].pitchers[0]) put(pair[0], pair[1].pitchers[0], LAB_PIT, true, n);
                });
            },
            run: function (sim) {
                var n = margin.length, cells = {}, joint = [], m = 0, t = 0;
                for (var i = 0; i < n; i++) {
                    var k = margin[i] + '|' + total[i];
                    if (!cells[k]) joint.push(cells[k] = [margin[i], total[i], 0]);
                    cells[k][2]++; m += margin[i]; t += total[i];
                }
                m /= n; t /= n;
                return {
                    win_prob: sim.homeWin, margin: m, total: t, home: (t + m) / 2, away: (t - m) / 2,
                    runs: n, game_runs: n, joint: joint, game_margin: margin, game_total: total,
                    players: order.map(function (key) { return rows[key]; }).filter(function (p) {
                        return Object.keys(p.stats).every(function (k) { return p.stats[k].length === n; });
                    })
                };
            }
        };
    }
    function labHitters(team) {
        var roster = validatedRosterForTeam(team, state.liveContext.teamRosters && state.liveContext.teamRosters[team.abbreviation]);
        return roster ? roster.players.filter(function (p) { return !isPitcherPosition(p.position); }) : [];
    }
    // The club without the men who sit. The rest keep their order and a bench bat, at the same
    // position when the club carries one, takes the last spot in the order.
    function labRoster(team, out) {
        var roster = state.liveContext.teamRosters[team.abbreviation], gone = {};
        out.forEach(function (id) { gone[id] = true; });
        var hitters = labHitters(team), nine = hitters.slice(0, 9), bench = hitters.slice(9).filter(function (p) { return !gone[p.mlbId]; });
        function group(pos) { return /^(LF|CF|RF|OF)$/.test(pos) ? 'OF' : pos === 'C' ? 'C' : 'IF'; }
        var lineup = nine.filter(function (p) { return !gone[p.mlbId]; });
        nine.filter(function (p) { return gone[p.mlbId]; }).forEach(function (sat) {
            var pick = bench.filter(function (p) { return p.position === sat.position; })[0]
                || bench.filter(function (p) { return group(p.position) === group(sat.position); })[0] || bench[0];
            if (!pick) return;
            bench.splice(bench.indexOf(pick), 1);
            lineup.push(sat.position && pick.position !== sat.position ? Object.assign({}, pick, { position: sat.position }) : pick);
        });
        if (lineup.length < 9) return null;
        var copy = Object.assign({}, roster);
        copy.players = lineup.concat(bench, roster.players.filter(function (p) { return isPitcherPosition(p.position); }));
        return copy;
    }
    function labInfo() {
        if (!labLast || !state.simulation || labLast.sim !== state.simulation || state.restored) return null;
        function side(name, team) {
            var used = labLast[name + 'Pitcher'];
            return {
                abbr: team.abbreviation, name: team.name,
                hitters: team.era === 'current' ? labHitters(team).slice(0, 9).map(function (p) { return { id: String(p.mlbId), name: p.name, pos: p.position }; }) : [],
                starters: pitcherOptionsFor(team, name, labLast.context).map(function (p) { return { id: p.id, name: p.name }; }),
                starter: used ? used.id : null
            };
        }
        return {
            run: labLast.run, seed: labLast.seed, weather: labLast.weather,
            roof: labLast.home.era !== 'historical' && COVERED_PARKS[labLast.home.abbreviation] || null,
            usual: labLast.home.era !== 'historical' && WX_USUAL[labLast.home.abbreviation] || null,
            conditions: SIM_WEATHER_CONDITIONS.map(function (w) { return { key: w.key, label: w.label }; }),
            teams: { away: side('away', labLast.away), home: side('home', labLast.home) }
        };
    }
    // One scenario on the same seed as the run on the page. change: { out: {away: [], home: []},
    // starter: {away, home}, weather, wx: {temp, windOut, rain}, neutral }. Everything it swaps is put back before it returns.
    function labScenario(change) {
        if (!labInfo()) return null;
        var base = labLast, rosters = state.liveContext.teamRosters, kept = {}, tap = labTap(), count = state.simulationCount;
        var opts = Object.assign({}, base.opts, { playOne: false, wpSamples: base.run.runs, labTap: tap, labWx: change.wx || null });
        ['away', 'home'].forEach(function (name) {
            var id = change.starter && change.starter[name];
            if (base[name + 'Pitcher']) opts[name + 'Pitcher'] = base[name + 'Pitcher'];
            if (id) pitcherOptionsFor(base[name], name, base.context).forEach(function (p) { if (p.id === id) opts[name + 'Pitcher'] = p; });
        });
        try {
            ['away', 'home'].forEach(function (name) {
                var out = change.out && change.out[name] || [], abbr = base[name].abbreviation;
                if (!out.length) return;
                var next = labRoster(base[name], out);
                if (!next) throw new Error('lineup');
                kept[abbr] = rosters[abbr];
                rosters[abbr] = next;
            });
            labNeutral = change.neutral === true;
            state.simulationCount = 1;
            var sim = simulate(base.away, base.home, base.context, base.seed, false, change.weather || base.weather, opts);
            return sim ? tap.run(sim) : null;
        } finally {
            labNeutral = false;
            state.simulationCount = count;
            Object.keys(kept).forEach(function (abbr) { rosters[abbr] = kept[abbr]; });
        }
    }
    function eventWinProbability(inputs, samples, statsOut, random, bbRandom, tap) {
        // REPRODUCIBLE_WIN_PROBABILITY_20260827: the Monte Carlo that produces the
        // displayed win % used Math.random, so it was NOT reproducible from the
        // seed even though the box score was. Two runs of the same seeded matchup
        // returned the same 5-4 final and win probabilities a couple of points
        // apart, which meant a shared result could not be reproduced, an A/B test
        // could not be paired, and roughly 1.1 points of pure sampling noise sat
        // on top of every measured game at 2,000 samples.
        //
        // The caller now passes a stream derived from the seed, and it is a
        // DIFFERENT stream from the one the box score draws on -- same seed, own
        // salt -- so the displayed game stays an independent draw from the same
        // distribution rather than becoming the first of the 2,000 samples.
        var rnd = typeof random === 'function' ? random : Math.random;
        // EXPECTED_RUNS_CONSISTENCY_20260623: optionally accumulate the mean simulated
        // runs per side over the SAME sample of games used for win probability, so the
        // caller can display expected runs that match the box scores exactly (one model).
        var homeWins = 0, total = 0, aSum = 0, hSum = 0;
        var aAvg = averagesNew(), hAvg = averagesNew();
        for (var i = 0; i < samples; i++) {
            var g = evSimGame(inputs.awaySide, inputs.homeSide, rnd, null, null, bbRandom || null);
            if (g.hRuns > g.aRuns) homeWins++;
            else if (g.aRuns > g.hRuns) { /* away */ } else homeWins += 0.5;
            aSum += g.aRuns; hSum += g.hRuns;
            if (statsOut) { averagesAdd(aAvg, inputs.awaySide, g.aInn); averagesAdd(hAvg, inputs.homeSide, g.hInn); }
            if (tap) tap.add(g, inputs.awaySide, inputs.homeSide);
            total++;
        }
        if (statsOut && total) {
            statsOut.awayMean = aSum / total; statsOut.homeMean = hSum / total;
            statsOut.averages = { away: averagesDone(aAvg, total), home: averagesDone(hAvg, total) };
        }
        return total ? homeWins / total : 0.5;
    }
    // Every batter who appeared, across all slots (starter first, then subs). With no
    // substitutions this is exactly side.lineup. Used everywhere team batting is summed,
    // because side.lineup only holds the CURRENT occupants and would drop the stats of
    // a starter who was pinch-hit / injured / ejected out of the game.
    function evAllBatters(side) {
        var occupants = [];
        if (Array.isArray(side.lineupSlots)) {
            side.lineupSlots.forEach(function (slotArr, slotIdx) {
                slotArr.forEach(function (b, occIdx) { occupants.push({ b: b, slot: slotIdx, sub: occIdx > 0 }); });
            });
        } else {
            side.lineup.forEach(function (b, slotIdx) { occupants.push({ b: b, slot: slotIdx, sub: false }); });
        }
        return occupants;
    }
    // keepUnnamed: RECONCILE_UNNAMED_ROWS_20261023. Display rows drop batters
    // with no verified name (a synthetic lineup when the roster feed is down)
    // so the box never shows invented players. The reconciliation compared the
    // event-log fold, which keeps every slot, against those FILTERED rows, so
    // every such game reported batting log=N engine=0: a false failure, in
    // pristine production too (300 of 300 roster-less current matchups). The
    // check now compares like with like; the display is unchanged.
    function evBatterRows(side, keepUnnamed) {
        // Stage 3: iterate the full slot history (starter first, then each
        // substitute in the same batting-order slot) so subs get their own line
        // indented under the starter. With no substitutions each slot has exactly
        // one occupant and this is identical to mapping side.lineup.
        return evAllBatters(side).map(function (rec) {
            var b = rec.b;
            var a = b.acc;
            // TMR_EVENTLOG_20260723: GAME rate stats are computed from this game's
            // own line and kept STRICTLY separate from the player's season figures.
            // The previous version silently swapped between game AVG, real-season
            // AVG and a fabricated OPS (avg * 2.55 + 0.18) in the same two columns.
            var tb = (a.b1 || 0) + 2 * (a.b2 || 0) + 3 * (a.b3 || 0) + 4 * (a.hr || 0);
            var obDen = a.ab + (a.bb || 0) + (a.hbp || 0) + (a.sf || 0);
            var gameAvg = a.ab > 0 ? a.h / a.ab : null;
            var gameObp = obDen > 0 ? (a.h + (a.bb || 0) + (a.hbp || 0)) / obDen : null;
            var gameSlg = a.ab > 0 ? tb / a.ab : null;
            return {
                name: b.name, playerName: b.playerName, rawPos: b.rawPos,
                slot: rec.slot, sub: rec.sub, subRole: b.isBench ? (b.rawPos === 'PH' ? 'PH' : 'sub') : null,
                pa: a.pa, ab: a.ab, r: a.r, h: a.h, hr: a.hr, rbi: a.rbi, bb: a.bb, ibb: a.ibb || 0,
                so: a.so, lob: a.lob, hbp: a.hbp || 0, gidp: a.gidp || 0, sf: a.sf || 0, sh: a.sac || 0,
                b1: a.b1 || 0, b2: a.b2, b3: a.b3, tb: tb, sb: a.sb || 0, cs: a.cs || 0,
                // game mode
                gameAvg: gameAvg, gameObp: gameObp, gameSlg: gameSlg,
                gameOps: (gameObp == null || gameSlg == null) ? null : gameObp + gameSlg,
                // season mode (real, never synthesised - null when unknown)
                seasonAvg: b.realAvg != null ? b.realAvg : null,
                seasonOps: b.realOps != null ? b.realOps : null,
                seasonSlg: b.realSlg != null ? b.realSlg : null,
                seasonObp: b.realObp != null ? b.realObp : null,
                statSource: b.statSource,
                // HEADSHOTS_20261001: display only, recovered from the engine pid.
                mlbId: (/^id(\d+)$/.exec(String(b.pid || '')) || [null, null])[1]
            };
        }).filter(function (row) { return keepUnnamed || row.name; });
    }
    // STARTER_ROW_VISIBILITY_FIX_20260727: root cause of a real live defect - a
    // pitcher (including the STARTER) injured/ejected in elMaybePitcherEvent
    // before recording a single out, walk, or hit (it fires once, the instant an
    // arm takes the mound, before any batter is faced) had every counting stat
    // still at zero, so the old outs/h/bb-only filter silently dropped him from
    // the pitching rows entirely - while the box score's separate away.starter/
    // home.starter DISPLAY field (populated straight from the selected starter
    // object, independent of this filter) still correctly named him. Result: a
    // player labeled "today's starter" who never appeared in the pitching table.
    // p.removed is set on EVERY pitcher who ever left the game for ANY reason
    // (natural handoff, mid-inning pull, injury, ejection) regardless of stats
    // recorded, and p.acc.bf>0 catches anyone who faced a batter (a reach-on-
    // error charges no h/bb but does increment bf) - together they cover every
    // real way a pitcher can have appeared without tripping the old stat check.
    // PITCHING_TABLE_ORDER_20261031: a box score lists pitchers in the order they
    // appeared. Rows were emitted in bullpen-ladder order (depth arms, setup,
    // closer), so whenever the closer worked before a depth arm (a tie game, an
    // extra inning) he was printed after a man who relieved him: 91 of 600
    // seeded team-games. The "last row" is also what pitcherDecisions treats as
    // the finisher (save, walk-off W/L). Stamped at the first batter faced (or the
    // extra-inning runner placed on his watch); counter only, no random draws.
    var EV_APPEAR_SEQ = 0;
    function evStampAppearance(p) {
        if (workloadV2() && p && p._appearSeq === undefined) p._appearSeq = ++EV_APPEAR_SEQ;
    }
    function evPitcherRows(side) {
        // PHANTOM_PITCHER_ROW_20260827: a man who never faced anybody did not
        // appear in the game.
        //
        // The `p.removed === true` clause listed any arm the engine had marked as
        // pulled, including one selected for a half-inning that ended before he
        // faced a batter -- zero batters faced, zero outs, a line of nothing. Real
        // box scores do not carry him; he warmed up. Measured on 300 seeded games
        // with real rosters: 12 such rows with the flags off, 9 with the release
        // candidate, so this predates the workload work rather than being caused
        // by it.
        //
        // Gated with the rest of the candidate so the flag-off path stays
        // byte-identical to production, which is the release gate's whole point.
        // The fix ships with the bundle it was validated in.
        var pitcherAppeared = function (p) {
            // A pitcher charged with a run appeared, even with no batter faced: the
            // extra-inning runner is charged to the man on the mound when the half
            // begins, and a pitcher hurt before his first batter still owns him.
            var worked = p.acc.bf > 0 || p.acc.outs > 0 || p.acc.h > 0 || p.acc.bb > 0 || p.acc.r > 0;
            return workloadV2() ? worked : (p.removed === true || worked);
        };
        var appeared = side.pitchers.filter(pitcherAppeared);
        if (workloadV2()) {
            appeared = appeared.map(function (p, i) { return { p: p, k: p._appearSeq === undefined ? 1e9 + i : p._appearSeq }; })
                .sort(function (x, y) { return x.k - y.k; }).map(function (x) { return x.p; });
        }
        return appeared.map(function (p) {
            var a = p.acc;
            // RELIEVER_HAND_20260623: show the real throw hand on bullpen arms (LHP/RHP)
            // when the profile is available; cosmetic only (does not affect the sim math).
            var handTag = p.hand === 'L' ? ' (LHP)' : p.hand === 'R' ? ' (RHP)' : '';
            return {
                name: p.name + handTag, outs: a.outs, ip: outsToIp(a.outs), h: a.h, r: a.r,
                er: Math.min(a.r, a.er), bb: a.bb, ibb: a.ibb || 0, so: a.so, hr: a.hr, hbp: a.hbp || 0,
                bf: a.bf || 0, pitches: a.pitches || 0, strikes: a.strikes || 0,
                fps: a.fps || 0, whiff: a.whiff || 0, ir: a.ir || 0, irs: a.irs || 0,
                enterMargin: p._enterMargin,
                // MANAGER_DECISION_REASONS_20261023: why he came out / went in,
                // recorded by the engine at the moment it made the decision.
                exitReason: p._exitReason || null,
                entryReason: p._entryReason || null,
                // His real season line, for the box row. Never derived from this
                // game, and null rather than a league average when unknown.
                seasonEra: p.seasonEra != null ? p.seasonEra : null,
                role: p.role || null,
                // HEADSHOTS_20261001: display only (player photo), never read by the sim.
                mlbId: p.mlbId || null
            };
        });
    }
    // Every situational stat here is EVENT-SOURCED from the simulated plate
    // appearances (June 4, 2026) — no post-hoc estimates, no random garnish.
    function evSummaryStats(side, runs, hits, errors, random) {
        var rows = evAllBatters(side).map(function (rec) { return rec.b.acc; });
        var doubles = sum(rows.map(function (r) { return r.b2; }));
        var triples = sum(rows.map(function (r) { return r.b3; }));
        var homeRuns = sum(rows.map(function (r) { return r.hr; }));
        var rbi = sum(rows.map(function (r) { return r.rbi; }));
        var walks = sum(rows.map(function (r) { return r.bb; }));
        var strikeouts = sum(rows.map(function (r) { return r.so; }));
        var singles = Math.max(0, hits - doubles - triples - homeRuns);
        var totalBases = singles + doubles * 2 + triples * 3 + homeRuns * 4;
        var totalPitches = 0, totalStrikes = 0;
        side.pitchers.forEach(function (p) {
            totalPitches += p.acc.pitches || 0; totalStrikes += p.acc.strikes || 0;
        });
        return {
            doubles: doubles, triples: triples, homeRuns: homeRuns, rbi: rbi, walks: walks, strikeouts: strikeouts,
            stolenBases: side.sb || 0, caughtStealing: side.cs || 0, leftOnBase: side.lob || 0,
            totalPitches: totalPitches, totalStrikes: totalStrikes, hits: hits, runs: runs, errors: errors,
            totalBases: totalBases, twoOutRbi: side.twoOutRbi || 0,
            lispLeft2Out: side.lisp2out || 0, gidp: side.gidp || 0,
            sacFlies: side.sf || 0, sacBunts: side.sacBunts || 0, hbp: side.hbp || 0,
            rispText: (side.rispHits || 0) + '-for-' + (side.rispAb || 0), pickoffs: side.pickoffs || 0,
            outfieldAssists: side.ofAssists || 0, dp: side.dpTurned || 0, ibb: side.ibb || 0,
            wildPitches: side.wp || 0, passedBalls: side.pb || 0, balks: side.bk || 0, interference: side.ci || 0
        };
    }
    // TURNING_POINT_20260725: a one-sentence postgame callout, derived purely
    // from the already-simulated per-inning run arrays (no new randomness).
    // Finds the inning where the eventual winner took the lead for good (the
    // last change of leader); if the winner led wire-to-wire (no lead change to
    // describe), falls back to naming their biggest single inning, then to a
    // generic "led throughout" line if the game was a stranger-than-fiction
    // shutout with no single big frame.
    function evOrdinal(n) {
        var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
        return n + (s[(v - 20) % 10] || s[v] || s[0]);
    }
    function evTurningPoint(aInn, hInn, awayName, homeName, awayFinal, homeFinal) {
        var aRun = 0, hRun = 0, lastLeader = null, leadInning = null;
        var maxLen = Math.max(aInn.length, hInn.length);
        for (var i = 0; i < maxLen; i++) {
            aRun += aInn[i] || 0;
            if (i < hInn.length) hRun += hInn[i] || 0;
            var leader = aRun > hRun ? 'away' : (hRun > aRun ? 'home' : null);
            if (leader && leader !== lastLeader) { lastLeader = leader; leadInning = i + 1; }
        }
        var winnerSide = homeFinal > awayFinal ? 'home' : 'away';
        var winnerName = winnerSide === 'home' ? homeName : awayName;
        if (lastLeader === winnerSide && leadInning != null) {
            return winnerName + ' took the lead for good in the ' + evOrdinal(leadInning) + '.';
        }
        var winnerInn = winnerSide === 'home' ? hInn : aInn;
        var bestInn = 0, bestRuns = 0;
        winnerInn.forEach(function (r, idx) { if ((r || 0) > bestRuns) { bestRuns = r || 0; bestInn = idx + 1; } });
        if (bestRuns >= 2) return winnerName + '’s ' + bestRuns + '-run ' + evOrdinal(bestInn) + ' proved decisive.';
        return winnerName + ' led throughout and was never seriously challenged.';
    }
    // WEATHER_DELAY_20260726: shared label for every place the "Final" badge is
    // rendered, so a suspended/weather-shortened game never displays the same
    // "FINAL" text as a genuinely completed game.
    function gameStatusLabel(box) {
        if (!box || !box.gameStatus || box.gameStatus === 'final') return 'Final';
        if (box.gameStatus === 'official') return 'Official (weather-shortened)';
        return 'Suspended';
    }
    function assembleEventBoxScore(inputs, away, home, awayPitcher, homePitcher, random, simWeather, bbRandom) {
        var scoringLog = [];
        var eventLog = elNewLog('sim-' + Date.now());
        var g = evSimGame(inputs.awaySide, inputs.homeSide, random, { scoring: scoringLog, el: eventLog }, simWeather, bbRandom);
        var awayHits = sum(evAllBatters(inputs.awaySide).map(function (rec) { return rec.b.acc.h; }));
        var homeHits = sum(evAllBatters(inputs.homeSide).map(function (rec) { return rec.b.acc.h; }));
        // Innings arrays are now complete per-inning (extras included). Home may be
        // one inning short when the bottom 9th was skipped — shown as X, never 0.
        // WEATHER_DELAY_20260726: a suspended/weather-shortened game must NEVER be
        // padded up to a false 9-inning minimum (evPadInnings pads with 0s, which
        // would fabricate a 4-0 shutout line for innings that were never played).
        // Only a genuine final (which always naturally has aInn.length >= 9
        // already, since the loop plays every top-9 unconditionally) uses the
        // floor; it is a no-op safety clamp there, never real padding.
        var weatherStopped = g.gameStatus && g.gameStatus !== 'final';
        var totalInnings = weatherStopped ? g.aInn.length : Math.max(9, g.aInn.length);
        var homeSkippedFinal = g.hInn.length < g.aInn.length;
        var awayInnings = evPadInnings(g.aInn, totalInnings);
        var homeInnings = evPadInnings(g.hInn, homeSkippedFinal ? totalInnings - 1 : totalInnings);
        var winner = g.hRuns > g.aRuns ? home : away;
        var loser = g.hRuns > g.aRuns ? away : home;
        var awayBatters = evBatterRows(inputs.awaySide);
        var homeBatters = evBatterRows(inputs.homeSide);
        var awayPitchers = evPitcherRows(inputs.awaySide);
        var homePitchers = evPitcherRows(inputs.homeSide);
        var awayLine = { team: away, innings: awayInnings, runs: g.aRuns, hits: awayHits, errors: g.aErr, starter: awayPitcher };
        var homeLine = { team: home, innings: homeInnings, runs: g.hRuns, hits: homeHits, errors: g.hErr, starter: homePitcher };
        awayLine.summaryStats = evSummaryStats(inputs.awaySide, g.aRuns, awayHits, g.aErr, random);
        homeLine.summaryStats = evSummaryStats(inputs.homeSide, g.hRuns, homeHits, g.hErr, random);
        var lineupStatusAway = lineupStatusFor(away, inputs.awaySide.roster);
        var lineupStatusHome = lineupStatusFor(home, inputs.homeSide.roster);
        var winnerPitcher = winner === home ? homePitcher : awayPitcher;
        var extraNote = g.extra > 9 ? ' (' + g.extra + ' innings)' : '';
        // TMR_EVENTLOG_20260723: the folded views are the authoritative derivation.
        // Stage 2 runs them ALONGSIDE the legacy accumulator output and records any
        // disagreement in `reconciliation`, so a mismatch is visible instead of silent.
        var folded = {
            lineScore: foldLineScore(eventLog),
            batting: { away: foldBatting(eventLog, 'away'), home: foldBatting(eventLog, 'home') },
            pitching: { away: foldPitching(eventLog, 'away'), home: foldPitching(eventLog, 'home') },
            playByPlay: foldPlayByPlay(eventLog),
            notes: { away: foldNotes(eventLog, 'away'), home: foldNotes(eventLog, 'home') }
        };
        var reconciliation = elReconcile(folded, {
            aRuns: g.aRuns, hRuns: g.hRuns, aHits: awayHits, hHits: homeHits, aErr: g.aErr, hErr: g.hErr,
            awayBatters: evBatterRows(inputs.awaySide, true), homeBatters: evBatterRows(inputs.homeSide, true),
            awayPitchers: awayPitchers, homePitchers: homePitchers,
            awaySide: inputs.awaySide, homeSide: inputs.homeSide
        });
        // WEATHER_DELAY_20260726: a one-clause note describing the stoppage itself
        // (condition, inning, duration, any forced pitching change), prepended to
        // whichever summary sentence fits the outcome. gameStatus/gameStatusLabel
        // (not the free-text summary) is the source of truth the UI reads for
        // final-vs-suspended-vs-official display logic elsewhere.
        var pregameNote = g.pregameDelay ? ' First pitch was delayed ' + g.pregameDelay.durationMinutes + ' minutes by ' + simWeatherByKey(simWeather ? simWeather.key : 'clear').label.toLowerCase() + '.' : '';
        var weatherNote = '';
        if (g.weatherDelay) {
            var wd = g.weatherDelay, wCond = simWeatherByKey(wd.weather);
            weatherNote = ' Play was stopped by ' + wCond.label.toLowerCase() + ' in the ' + wd.half + ' of the ' + evOrdinal(wd.inning) + ' (a ' + wd.durationMinutes + '-minute delay).';
            wd.pitcherChanges.forEach(function (c) { weatherNote += ' ' + c.pitcher + ' did not return after the delay.'; });
        }
        var summaryText;
        if (g.gameStatus === 'suspended') {
            summaryText = pregameNote + ' Game suspended.' + weatherNote + ' ' + away.name + ' ' + g.aRuns + ', ' + home.name + ' ' + g.hRuns + ' at the moment of the stoppage - no decision has been recorded; in a real broadcast this game would resume from this exact point.';
        } else if (g.gameStatus === 'official') {
            summaryText = pregameNote + ' ' + winner.name + ' wins an official, weather-shortened game over ' + loser.name + ', ' + Math.max(g.aRuns, g.hRuns) + '-' + Math.min(g.aRuns, g.hRuns) + '.' + weatherNote + ' ' + (winnerPitcher ? winnerPitcher.name + ' starts for the winning side. ' : '') + 'Box score simulated plate-appearance by plate-appearance.';
        } else {
            summaryText = pregameNote + ' ' + winner.name + ' defeats ' + loser.name + ', ' + Math.max(g.aRuns, g.hRuns) + '-' + Math.min(g.aRuns, g.hRuns) + extraNote + '.' + weatherNote + ' ' + (winnerPitcher ? winnerPitcher.name + ' starts for the winning side. ' : '') + evTurningPoint(g.aInn, g.hInn, away.name, home.name, g.aRuns, g.hRuns) + ' Box score simulated plate-appearance by plate-appearance.';
        }
        summaryText = summaryText.trim();
        return {
            runId: String(Date.now()) + '-' + Math.floor(random() * 1000000),
            totalInnings: totalInnings, homeSkippedFinal: homeSkippedFinal,
            walkOff: g.walkOff, extraInnings: g.extra > 9,
            derivedWinPitcherName: g.derivedWinPitcherName, derivedLosePitcherName: g.derivedLosePitcherName,
            gameStatus: g.gameStatus, weatherDelay: g.weatherDelay, pregameDelay: g.pregameDelay, simWeather: simWeather ? { key: simWeather.key, label: simWeather.label, description: simWeather.description } : null,
            scoringLog: scoringLog,
            eventLog: eventLog, folded: folded, reconciliation: reconciliation,
            away: awayLine, home: homeLine, winner: winner, loser: loser,
            players: {
                away: { batters: awayBatters, pitchers: awayPitchers, rosterSource: evRosterSource(inputs.awaySide), lineupStatus: lineupStatusAway },
                home: { batters: homeBatters, pitchers: homePitchers, rosterSource: evRosterSource(inputs.homeSide), lineupStatus: lineupStatusHome }
            },
            summary: summaryText,
            pitcherLines: [
                away.name + ': ' + (awayPitchers[0] ? awayPitchers[0].name + ' ' + awayPitchers[0].ip + ' IP, ' + awayPitchers[0].h + ' H, ' + awayPitchers[0].r + ' R, ' + awayPitchers[0].so + ' K' : 'Starter unavailable'),
                home.name + ': ' + (homePitchers[0] ? homePitchers[0].name + ' ' + homePitchers[0].ip + ' IP, ' + homePitchers[0].h + ' H, ' + homePitchers[0].r + ' R, ' + homePitchers[0].so + ' K' : 'Starter unavailable')
            ],
            keyPerformers: [evTopHitter(awayBatters, away), evTopHitter(homeBatters, home)]
        };
    }
    // =====================================================================
    // TMR_EVENTLOG reducers. Each is a pure fold over log.events. Nothing here
    // reads the engine's mutable accumulators, so the reducer output is an
    // INDEPENDENT derivation of the same game - which is exactly what makes it
    // a real cross-check (see foldShadowCompare / validate-boxscore-events.cjs).
    // =====================================================================
    function elIsPa(e) {
        return e.eventType === EL_TYPES.PA;
    }
    function foldLineScore(log) {
        var away = { innings: [], r: 0, h: 0, e: 0, lob: 0 };
        var home = { innings: [], r: 0, h: 0, e: 0, lob: 0 };
        var HIT = { '1B': 1, '2B': 1, '3B': 1, HR: 1 };
        log.events.forEach(function (e) {
            var bat = e.battingTeam === 'home' ? home : away;
            var fld = e.battingTeam === 'home' ? away : home;
            if (e.eventType === EL_TYPES.INNING_START) {
                while (bat.innings.length < e.inning) bat.innings.push(0);
            } else if (e.eventType === EL_TYPES.INNING_END) {
                bat.lob += e.lob || 0;
            } else {
                if (elIsPa(e)) {
                    if (HIT[e.result.code]) bat.h++;
                    if (e.result.code === 'E' || e.result.advError) fld.e++;
                }
                // WP/PASSED_BALL/BALK/INTERFERENCE also carry runsScored (a runner
                // advancing home on one of these is not a plate appearance, but the
                // run is just as real) - line score totals must count them or they
                // silently drift from the live accumulators (and from foldPitching/
                // foldBatting, whose own run-crediting is already unconditional).
                if ((e.runsScored || []).length) {
                    bat.r += e.runsScored.length;
                    if (bat.innings.length >= e.inning) bat.innings[e.inning - 1] += e.runsScored.length;
                }
            }
        });
        return { away: away, home: home };
    }
    function foldBatting(log, team) {
        // Keyed by slot + player, so a substitute in the same batting-order slot is
        // its OWN row (starter and sub appear separately, as on a real box score),
        // while rows stay ordered by batting slot then entry order.
        var rows = {}, order = [];
        function row(slot, name) {
            var key = slot + '|' + (name || '?');
            if (!rows[key]) {
                rows[key] = {
                    slot: slot, name: name, entry: order.length, sub: false, pa: 0, ab: 0, r: 0, h: 0,
                    b1: 0, b2: 0, b3: 0, hr: 0, rbi: 0, bb: 0, ibb: 0, so: 0, hbp: 0, sb: 0, cs: 0,
                    gidp: 0, sf: 0, sh: 0, lob: 0, tb: 0
                };
                order.push(rows[key]);
            }
            return rows[key];
        }
        log.events.forEach(function (e) {
            if (e.battingTeam !== team && !(e.eventType === EL_TYPES.SUB && e.subjectTeam === team)) return;
            if (e.eventType === EL_TYPES.SUB && e.substitutionData && e.substitutionData.role !== 'P' && e.subjectTeam === team) {
                var sr = row(e.substitutionData.slot, e.substitutionData.in);
                sr.sub = true;
                return;
            }
            if (e.battingTeam !== team) return;
            if (elIsPa(e)) {
                var r = row(e.batterSlot, e.batterId);
                var c = e.result.code;
                r.pa++;
                if (c !== 'BB' && c !== 'IBB' && c !== 'HBP' && c !== 'SF' && c !== 'SH') r.ab++;
                if (c === '1B') { r.h++; r.b1++; r.tb += 1; }
                else if (c === '2B') { r.h++; r.b2++; r.tb += 2; }
                else if (c === '3B') { r.h++; r.b3++; r.tb += 3; }
                else if (c === 'HR') { r.h++; r.hr++; r.tb += 4; }
                else if (c === 'BB') r.bb++;
                else if (c === 'IBB') { r.bb++; r.ibb++; }
                else if (c === 'HBP') r.hbp++;
                else if (c === 'K') r.so++;
                else if (c === 'SF') r.sf++;
                else if (c === 'SH') r.sh++;
                else if (c === 'GIDP') r.gidp++;
                r.rbi += (e.runsScored || []).filter(function (x) { return x.rbiCredited; }).length;
            }
            (e.runsScored || []).forEach(function (x) {
                if (x.runnerSlot === undefined || x.runnerSlot === null) return;
                row(x.runnerSlot, x.runnerId).r++;
            });
            if (e.eventType === EL_TYPES.STEAL && e.runnerSlot != null) {
                var st = row(e.runnerSlot, e.runnerId);
                if (e.safe) st.sb++; else st.cs++;
            }
            if (e.eventType === EL_TYPES.INNING_END && e.lob) {
                // Charge the batter who made the inning-ending out, as on a real
                // box score: the last PA of the half that produced the third out.
                var prev = null;
                for (var i = log.events.indexOf(e) - 1; i >= 0; i--) {
                    var p = log.events[i];
                    if (p.eventType === EL_TYPES.INNING_START) break;
                    if (elIsPa(p) && p.outsAfter > p.outsBefore) { prev = p; break; }
                }
                if (prev) row(prev.batterSlot, prev.batterId).lob += e.lob;
            }
        });
        return order.sort(function (a, b) { return (a.slot - b.slot) || (a.entry - b.entry); });
    }
    function foldPitching(log, team) {
        // `team` is the FIELDING side here.
        var arms = {}, order = [];
        function row(name) {
            if (!arms[name]) {
                arms[name] = {
                    name: name, outs: 0, bf: 0, h: 0, r: 0, er: 0, bb: 0, ibb: 0, so: 0, hr: 0, hbp: 0,
                    pitches: 0, strikes: 0, fps: 0, whiff: 0, gb: 0, fb: 0, ir: 0, irs: 0, entered: null
                };
                order.push(name);
            }
            return arms[name];
        }
        var HIT = { '1B': 1, '2B': 1, '3B': 1, HR: 1 };
        log.events.forEach(function (e) {
            if (e.fieldingTeam !== team) return;
            if (e.eventType === EL_TYPES.SUB && e.substitutionData && e.substitutionData.role === 'P') {
                var inc = row(e.substitutionData.in);
                if (inc.entered === null) inc.entered = { inning: e.inning, half: e.half };
                inc.ir += e.substitutionData.inheritedRunners || 0;
                // STARTER_ROW_VISIBILITY_FIX_20260727: the outgoing pitcher must get
                // a row here too, even with zero other stats - the INJURY/EJECTION
                // event that triggered this SUB is stamped with the INCOMING
                // pitcher's pitcherId (elEmit's auto-stamp reads the reassigned
                // `pitcher` variable, which has already changed by the time it
                // fires), so `row(e.pitcherId)` below never creates one for him. A
                // pitcher (including the starter) pulled before recording a single
                // stat would otherwise never appear in this independent fold at
                // all, while evPitcherRows (the live-accumulator side) now
                // correctly includes him - an undetected fork between the two.
                if (e.substitutionData.out) row(e.substitutionData.out);
                return;
            }
            if (!e.pitcherId) return;
            var p = row(e.pitcherId);
            if (p.entered === null) p.entered = { inning: e.inning, half: e.half };
            p.outs += Math.max(0, (e.outsAfter || 0) - (e.outsBefore || 0));
            (e.pitches || []).forEach(function (pt) {
                p.pitches++;
                if (pt.call !== 'B' && pt.call !== 'H') p.strikes++;
                if (pt.n === 1 && pt.call !== 'B' && pt.call !== 'H') p.fps++;
                if (pt.call === 'SS') p.whiff++;
            });
            if (elIsPa(e)) {
                p.bf++;
                var c = e.result.code;
                if (HIT[c]) p.h++;
                if (c === 'HR') p.hr++;
                if (c === 'BB') p.bb++;
                if (c === 'IBB') { p.bb++; p.ibb++; }
                if (c === 'HBP') p.hbp++;
                if (c === 'K') p.so++;
                if (e.result.bip) { if (e.result.bip.type === 'GB') p.gb++; else p.fb++; }
            }
            (e.runsScored || []).forEach(function (x) {
                var charged = row(x.chargedPitcherId || e.pitcherId);
                charged.r++;
                if (x.earned) charged.er++;
                if (x.chargedPitcherId && x.chargedPitcherId !== e.pitcherId) p.irs++;
            });
        });
        return order.map(function (n) { return arms[n]; });
    }
    function foldPlayByPlay(log) {
        var halves = [], cur = null;
        log.events.forEach(function (e) {
            if (e.eventType === EL_TYPES.INNING_START) {
                cur = {
                    inning: e.inning, half: e.half,
                    battingTeamAbbr: e.battingTeamAbbr, fieldingTeamAbbr: e.fieldingTeamAbbr,
                    plays: [], runs: 0, hits: 0, lob: 0,
                    scoreStart: e.scoreBefore
                };
                halves.push(cur);
                return;
            }
            if (!cur) return;
            if (e.eventType === EL_TYPES.INNING_END) {
                cur.lob = e.lob || 0; cur.runs = e.runsThisHalf || 0; cur.scoreEnd = e.scoreAfter;
                return;
            }
            if (e.eventType === EL_TYPES.GAME_END) return;
            var HIT = { '1B': 1, '2B': 1, '3B': 1, HR: 1 };
            if (elIsPa(e) && HIT[e.result.code]) cur.hits++;
            cur.plays.push({
                seq: e.seq, type: e.eventType,
                batter: e.batterId || null, pitcher: e.pitcherId || null,
                code: e.result.code, detail: e.result.detail,
                basesBefore: e.baseStateBefore, basesAfter: e.baseStateAfter,
                outsBefore: e.outsBefore, outsAfter: e.outsAfter,
                runs: (e.runsScored || []).length, rbi: e.rbi || 0,
                scoreAfter: e.scoreAfter,
                bip: (e.result && e.result.bip) || null,
                pitches: e.pitches || [],
                sub: e.substitutionData || null,
                wpBefore: e.winProbBefore, wpAfter: e.winProbAfter, wpa: e.wpaDelta, li: e.leverageIndex
            });
        });
        return halves;
    }
    function foldNotes(log, team) {
        // OPTIONAL_FIELD_INIT_20260726: every collection this fold can produce is
        // initialized here up front, even ones that may end up empty (a game with
        // zero substitutions/ejections is common and must never be a "missing
        // field" case for a consumer). No field on this object is ever created
        // lazily inside the loop below - `n.x.push(...)` always has a real array
        // to push onto, on every game, regardless of what happened in it.
        var n = {
            doubles: [], triples: [], homeRuns: [], rbi: [], twoOutRbi: 0, sacFlies: [], sacBunts: [],
            gidp: [], risp: { h: 0, ab: 0 }, lob: 0,
            sb: [], cs: [], pickoffs: [], outsOnBases: 0,
            errors: [], dp: 0, ofAssists: 0,
            hbp: [], ibb: [], inherited: 0, inheritedScored: 0,
            pitchingChanges: [], injuries: [], ejections: [], substitutions: []
        };
        log.events.forEach(function (e) {
            var isBat = e.battingTeam === team;
            var isFld = e.fieldingTeam === team;
            if (elIsPa(e) && isBat) {
                var c = e.result.code, b = e.batterId;
                if (c === '2B') n.doubles.push(b);
                else if (c === '3B') n.triples.push(b);
                else if (c === 'HR') n.homeRuns.push({ batter: b, inning: e.inning, half: e.half, runs: (e.runsScored || []).length, off: e.pitcherId, dist: e.result.bip && e.result.bip.dist });
                else if (c === 'SF') n.sacFlies.push(b);
                else if (c === 'SH') n.sacBunts.push(b);
                else if (c === 'GIDP') n.gidp.push(b);
                else if (c === 'HBP') n.hbp.push(b);
                else if (c === 'IBB') n.ibb.push(b);
                var rbis = (e.runsScored || []).filter(function (x) { return x.rbiCredited; }).length;
                if (rbis) n.rbi.push({ batter: b, rbi: rbis });
                if (e.outsBefore === 2 && rbis) n.twoOutRbi += rbis;
                var risp = e.baseStateBefore && (e.baseStateBefore[1] !== null || e.baseStateBefore[2] !== null);
                var countsAsAb = c !== 'BB' && c !== 'IBB' && c !== 'HBP' && c !== 'SF' && c !== 'SH';
                if (risp && countsAsAb) { n.risp.ab++; if (c === '1B' || c === '2B' || c === '3B' || c === 'HR') n.risp.h++; }
            }
            if (elIsPa(e) && isFld && (e.result.code === 'E' || e.result.advError)) n.errors.push({ pos: e.result.bip && e.result.bip.field, inning: e.inning });
            if (elIsPa(e) && isFld && (e.result.code === 'GIDP' || e.result.airDp)) n.dp++;
            if (elIsPa(e) && isFld && e.result.ofAssist) n.ofAssists++;
            if (e.eventType === EL_TYPES.STEAL && isBat) { if (e.safe) n.sb.push(e.runnerId); else { n.cs.push(e.runnerId); n.outsOnBases++; } }
            if (e.eventType === EL_TYPES.PICKOFF && isBat) { n.pickoffs.push(e.runnerId); n.outsOnBases++; }
            if (e.eventType === EL_TYPES.INNING_END && isBat) n.lob += e.lob || 0;
            if (e.eventType === EL_TYPES.SUB && isFld && e.substitutionData && e.substitutionData.role === 'P') {
                n.pitchingChanges.push(Object.assign({ inning: e.inning, half: e.half }, e.substitutionData));
                n.inherited += e.substitutionData.inheritedRunners || 0;
            }
            // Substitutions, injuries and ejections attribute to the SUBJECT's team.
            if (e.eventType === EL_TYPES.SUB && e.subjectTeam === team && e.substitutionData && e.substitutionData.role !== 'P') {
                n.substitutions.push(e.substitutionData);
            }
            if (e.eventType === EL_TYPES.INJURY && e.subjectTeam === team && e.injuryData) n.injuries.push(e.injuryData);
            if (e.eventType === EL_TYPES.EJECTION && e.subjectTeam === team && e.ejectionData) n.ejections.push(e.ejectionData);
        });
        // Inherited runners that scored, read straight off the run ledger.
        log.events.forEach(function (e) {
            if (e.fieldingTeam !== team) return;
            (e.runsScored || []).forEach(function (x) {
                if (x.chargedPitcherId && e.pitcherId && x.chargedPitcherId !== e.pitcherId) n.inheritedScored++;
            });
        });
        return n;
    }
    // Stage-2 shadow compare: the reducers (folded from the event log) must agree
    // with the engine accumulators on every shared quantity. Any disagreement is a
    // real defect in one of the two derivations and is surfaced, never smoothed.
    function elReconcile(folded, eng) {
        var issues = [];
        function eq(label, a, b) { if (a !== b) issues.push(label + ': log=' + a + ' engine=' + b); }
        var ls = folded.lineScore;
        eq('awayRuns', ls.away.r, eng.aRuns);
        eq('homeRuns', ls.home.r, eng.hRuns);
        eq('awayHits', ls.away.h, eng.aHits);
        eq('homeHits', ls.home.h, eng.hHits);
        eq('awayErrors', ls.away.e, eng.aErr);
        eq('homeErrors', ls.home.e, eng.hErr);
        function tot(rows, k) { return rows.reduce(function (t, r) { return t + (Number(r[k]) || 0); }, 0); }
        ['away', 'home'].forEach(function (sideKey) {
            var fb = folded.batting[sideKey], eb = sideKey === 'away' ? eng.awayBatters : eng.homeBatters;
            ['ab', 'r', 'h', 'hr', 'rbi', 'bb', 'so'].forEach(function (k) {
                eq(sideKey + 'Bat.' + k, tot(fb, k), tot(eb, k));
            });
            var fp = folded.pitching[sideKey], ep = sideKey === 'away' ? eng.awayPitchers : eng.homePitchers;
            ['outs', 'h', 'r', 'bb', 'so', 'hr'].forEach(function (k) {
                eq(sideKey + 'Pit.' + k, tot(fp, k), tot(ep, k));
            });
            // Pitch log must equal the pitch count, exactly (validation item 8).
            var side = sideKey === 'away' ? eng.awaySide : eng.homeSide;
            var accP = side.pitchers.reduce(function (t, p) { return t + (p.acc.pitches || 0); }, 0);
            var accS = side.pitchers.reduce(function (t, p) { return t + (p.acc.strikes || 0); }, 0);
            eq(sideKey + 'Pit.pitches', tot(fp, 'pitches'), accP);
            eq(sideKey + 'Pit.strikes', tot(fp, 'strikes'), accS);
        });
        // Cross-side: a staff's hits allowed equal the opposing lineup's hits.
        eq('awayStaffH!=homeBatH', tot(folded.pitching.away, 'h'), tot(folded.batting.home, 'h'));
        eq('homeStaffH!=awayBatH', tot(folded.pitching.home, 'h'), tot(folded.batting.away, 'h'));
        eq('awayStaffR!=homeRuns', tot(folded.pitching.away, 'r'), ls.home.r);
        eq('homeStaffR!=awayRuns', tot(folded.pitching.home, 'r'), ls.away.r);
        return { clean: issues.length === 0, issues: issues };
    }
    function evPadInnings(innArr, count) {
        var innings = innArr.slice(0, count);
        while (innings.length < count) innings.push(0);
        return innings;
    }
    function evRosterSource(side) {
        if (side.hasNamedLineup) return side.roster.source || 'Projected lineup from verified active roster names';
        return 'Synthetic league-average lineup (verified roster unavailable; names not shown)';
    }
    function evTopHitter(batters, team) {
        var best = batters.slice().sort(function (a, b) { return (b.h * 2 + b.hr * 3 + b.rbi) - (a.h * 2 + a.hr * 3 + a.rbi); })[0];
        if (!best || !best.playerName) return team.abbreviation + ' lineup contributed across the order';
        return team.abbreviation + ': ' + best.playerName + ' ' + best.h + '-for-' + best.ab + (best.hr ? ', ' + best.hr + ' HR' : '') + (best.rbi ? ', ' + best.rbi + ' RBI' : '');
    }
    var ratingRefCache = null;
    function ratingReference() {
        if (ratingRefCache) return ratingRefCache;
        var pool = (LOCAL_TEAMS && LOCAL_TEAMS.current) || [];
        var axes = ['offense', 'runPrevention', 'startingPitching', 'bullpen'];
        var ref = {};
        axes.forEach(function (axis) {
            var vals = [];
            pool.forEach(function (t) { if (t && isFinite(t[axis])) vals.push(t[axis]); });
            // A missing or malformed table falls back to the old assumption
            // rather than to a mean of nothing.
            ref[axis] = vals.length ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length : 100;
        });
        ratingRefCache = ref;
        return ref;
    }

    function expectedRunsFor(offenseTeam, defenseTeam, homeBonus) {
        var ref = ratingReference();
        var offenseLift = (offenseTeam.offense - ref.offense) * 0.05;
        var starterDrag = (ref.startingPitching - defenseTeam.startingPitching) * 0.025;
        var bullpenDrag = (ref.bullpen - defenseTeam.bullpen) * 0.021;
        var preventionDrag = (ref.runPrevention - defenseTeam.runPrevention) * 0.021;
        return clamp(4.45 + offenseLift + starterDrag + bullpenDrag + preventionDrag + homeBonus, 2.0, 9.7);
    }
    function volatilityLabel(value) {
        if (value >= 1.07) return 'High';
        if (value <= 0.97) return 'Low';
        return 'Medium';
    }
    // MLB_CONFIDENCE_FROM_PROBABILITY_20261030: the label describes the win
    // probability the visitor is shown, nothing else. It used to also fire on a
    // rating gap, so a 52% projection could read "Strong lean" next to its own
    // number. One input now: the projected winner's simulated win probability.
    function confidenceLabel(winPct) {
        if (winPct >= 0.64) return 'Strong lean';
        if (winPct >= 0.56) return 'Moderate lean';
        return 'Tight matchup';
    }
    function eraAdjustmentNote(away, home) {
        if (away.era === 'historical' && home.era === 'historical') return 'Classic teams normalized by era';
        if (away.era === 'historical' || home.era === 'historical') return 'Cross-era ratings normalized';
        return 'Same-era current baseline';
    }
    function modeHelpText() {
        if (state.preset === 'historical') return 'Classic Teams mode compares curated historical clubs on era-normalized baseline ratings.';
        if (state.preset === 'mixed') return 'Mixed Era Matchup mode normalizes current and classic teams into one simulator baseline.';
        if (state.preset === 'custom') return 'Custom mode uses the selected pool for each side.';
        return 'Current Teams mode compares two modern MLB baseline profiles.';
    }
    function simulationModeLabel() {
        if (state.preset === 'historical') return 'Classic baseline';
        if (state.preset === 'mixed') return 'Mixed-era baseline';
        if (state.preset === 'custom') return 'Custom baseline';
        return 'Current baseline';
    }
    function verifiedLiveInputs() {
        return state.liveInputs.filter(function (source) { return source.verified; });
    }
    function dataModeLabel() {
        return verifiedLiveInputs().length ? 'Verified live inputs' : 'Baseline ratings';
    }
    function dataModeDetail() {
        if (state.backendProjectionStatus && state.backendProjectionStatus.reason === 'missing_config') {
            return 'Backend live projection feed is not active because ' + state.backendProjectionStatus.missingEnv.join(', ') + ' is not configured. Baseline simulation remains available.';
        }
        if (state.awayPool === 'historical' || state.homePool === 'historical') return 'Classic and mixed-era matchups use historical baseline model ratings; live inputs are current-game only.';
        if (verifiedLiveInputs().length) return 'Verified live inputs are connected for this simulation where explicitly listed.';
        return 'Verified live inputs are unavailable, so this matchup will use internal baseline ratings.';
    }

    // DATA_MODE_CHIP_20260622: prominent per-run "Live-informed vs Baseline only" chip.
    function renderDataModeChip(result) {
        var el = byId('dataModeChip');
        if (!el) return;
        var base = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0 2px;padding:8px 12px;border-radius:9px;font-size:0.8rem;line-height:1.4;color:#e7ecf3;';
        if (!result) {
            el.setAttribute('data-mode', 'idle');
            el.style.cssText = base + 'border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.04);';
            el.innerHTML = '<span style="width:9px;height:9px;border-radius:50%;background:#8b95a7;flex:none;"></span>'
                + '<strong>Data mode</strong>'
                + '<span style="opacity:0.8;">Run a simulation to see which inputs were live vs baseline.</span>';
            return;
        }
        var used = (result.dataSourcesUsed || []);
        var live = used.length > 0;
        var color = live ? '#22c55e' : '#f5b301';
        el.setAttribute('data-mode', live ? 'live' : 'baseline');
        el.style.cssText = base + 'border:1px solid ' + (live ? 'rgba(34,197,94,0.4)' : 'rgba(245,179,1,0.4)')
            + ';background:' + (live ? 'rgba(34,197,94,0.10)' : 'rgba(245,179,1,0.10)') + ';';
        var head = live
            ? 'Live-informed (' + used.length + ' ' + (used.length === 1 ? 'feed' : 'feeds') + ')'
            : 'Baseline only';
        var detail = live
            ? 'Live: ' + used.join(', ')
            : 'No live feeds matched this matchup; internal baseline ratings used.';
        el.innerHTML = '<span style="width:9px;height:9px;border-radius:50%;background:' + color + ';flex:none;"></span>'
            + '<strong style="color:' + color + ';">' + head + '</strong>'
            + '<span style="opacity:0.85;">' + detail + '</span>';
    }

    function parseRecord(summary) {
        var match = String(summary || '').match(/(\d+)\s*-\s*(\d+)/);
        if (!match) return null;
        var wins = Number(match[1]);
        var losses = Number(match[2]);
        var total = wins + losses;
        if (!total) return null;
        return { wins: wins, losses: losses, pct: wins / total, summary: wins + '-' + losses };
    }
    function recordFromCompetitor(comp) {
        var records = Array.isArray(comp && comp.records) ? comp.records : [];
        var overall = records.filter(function (record) { return record && (record.name === 'overall' || record.type === 'total'); })[0] || records[0];
        return parseRecord(overall && overall.summary);
    }
    function probableFromCompetitor(comp) {
        var probable = Array.isArray(comp && comp.probables) ? comp.probables[0] : null;
        if (!probable) return null;
        var eraStat = (probable.statistics || []).filter(function (stat) { return stat && String(stat.abbreviation || stat.name).toUpperCase() === 'ERA'; })[0];
        var era = eraStat ? Number(eraStat.displayValue) : null;
        return {
            name: probable.athlete && (probable.athlete.displayName || probable.athlete.fullName) || probable.displayName || 'Probable starter',
            record: probable.record || '',
            era: Number.isFinite(era) ? era : null
        };
    }
    function extractWeather(event) {
        var weather = event && event.weather || null;
        if (!weather) return null;
        var temp = Number(weather.temperature != null ? weather.temperature : weather.highTemperature);
        return {
            display: weather.displayValue || '',
            temperature: Number.isFinite(temp) ? temp : null,
            precipitation: Number(weather.precipitation),
            gust: Number(weather.gust)
        };
    }
    function extractEspnEvent(event) {
        var comp = event && event.competitions && event.competitions[0];
        var competitors = comp && Array.isArray(comp.competitors) ? comp.competitors : [];
        var home = competitors.filter(function (team) { return team.homeAway === 'home'; })[0];
        var away = competitors.filter(function (team) { return team.homeAway === 'away'; })[0];
        if (!home || !away) return null;
        var homeName = home.team && (home.team.displayName || home.team.name);
        var awayName = away.team && (away.team.displayName || away.team.name);
        return {
            id: event.id,
            homeTeam: homeName,
            awayTeam: awayName,
            commenceTime: event.date || comp.date,
            completed: !!(event.status && event.status.type && event.status.type.completed),
            statusDetail: event.status && event.status.type && (event.status.type.shortDetail || event.status.type.detail || event.status.type.description) || 'Scheduled',
            homeScore: home.score != null ? Number(home.score) : null,
            awayScore: away.score != null ? Number(away.score) : null,
            venue: comp.venue && comp.venue.fullName ? {
                name: comp.venue.fullName,
                city: comp.venue.address && comp.venue.address.city || '',
                state: comp.venue.address && comp.venue.address.state || '',
                indoor: comp.venue.indoor === true
            } : null,
            weather: extractWeather(event),
            homeRecord: recordFromCompetitor(home),
            awayRecord: recordFromCompetitor(away),
            homeStarter: probableFromCompetitor(home),
            awayStarter: probableFromCompetitor(away)
        };
    }
    function summaryForEvent(id) {
        return id && state.liveContext.espnSummaries ? state.liveContext.espnSummaries[id] || null : null;
    }
    function injuryStatus(item) {
        return item && (item.status || item.shortStatus || item.type && (item.type.abbreviation || item.type.description) || item.athlete && item.athlete.status && (item.athlete.status.abbreviation || item.athlete.status.name)) || '';
    }
    function injuryDetail(item) {
        return item && item.details && (item.details.type || item.details.detail || item.details.displayDetail || item.details.displayDescription) || '';
    }
    function injuryPosition(item) {
        return item && item.athlete && item.athlete.position && (item.athlete.position.abbreviation || item.athlete.position.displayName) || '';
    }
    function teamInjuryReport(summary, team) {
        var groups = Array.isArray(summary && summary.injuries) ? summary.injuries : [];
        var group = groups.filter(function (entry) { return entry && entry.team && normalizeName(entry.team.displayName) === normalizeName(team.name); })[0];
        var injuries = group && Array.isArray(group.injuries) ? group.injuries : [];
        if (!injuries.length) return null;
        var ilCount = injuries.filter(function (item) { return /IL|injured/i.test(injuryStatus(item)); }).length;
        var dayToDay = injuries.filter(function (item) { return /day/i.test(injuryStatus(item)); }).length;
        var rpCount = injuries.filter(function (item) { return /RP|Relief/i.test(injuryPosition(item)); }).length;
        var notable = injuries.slice(0, 3).map(function (item) {
            var name = item && item.athlete && (item.athlete.displayName || item.athlete.fullName) || 'Listed player';
            var pos = injuryPosition(item);
            var status = injuryStatus(item);
            var detail = injuryDetail(item);
            return name + (pos ? ' ' + pos : '') + (status ? ' ' + status : '') + (detail ? ' - ' + detail : '');
        });
        return {
            count: injuries.length,
            ilCount: ilCount,
            dayToDay: dayToDay,
            relieverCount: rpCount,
            notable: notable,
            summary: injuries.length + ' listed' + (ilCount ? ', ' + ilCount + ' IL' : '') + (rpCount ? ', ' + rpCount + ' RP' : '')
        };
    }
    function collectRosterPlayers(entry) {
        var players = [];
        function add(item) {
            if (!item) return;
            var athlete = item.athlete || item;
            var name = athlete.displayName || athlete.fullName || athlete.name;
            if (!name) return;
            players.push({
                name: name,
                position: athlete.position && (athlete.position.abbreviation || athlete.position.displayName) || item.position && item.position.abbreviation || ''
            });
        }
        (entry.roster || []).forEach(add);
        (entry.athletes || []).forEach(add);
        (entry.groups || []).forEach(function (group) { (group.athletes || group.roster || []).forEach(add); });
        var seen = {};
        return players.filter(function (player) {
            var key = normalizeName(player.name);
            if (seen[key]) return false;
            seen[key] = true;
            return true;
        });
    }
    function teamRosterContext(summary, team) {
        var groups = Array.isArray(summary && summary.rosters) ? summary.rosters : [];
        var group = groups.filter(function (entry) { return entry && entry.team && normalizeName(entry.team.displayName) === normalizeName(team.name); })[0];
        var players = group ? collectRosterPlayers(group) : [];
        if (!players.length) return null;
        var relievers = players.filter(function (player) { return /RP|Relief/i.test(player.position); }).length;
        return { count: players.length, relievers: relievers, players: players, summary: players.length + ' ESPN summary roster players' + (relievers ? ', ' + relievers + ' RP' : ''), source: 'ESPN summary roster - not used for current player rows' };
    }
    function summaryContext(summary, away, home) {
        if (!summary) return null;
        var injuries = {
            away: teamInjuryReport(summary, away),
            home: teamInjuryReport(summary, home)
        };
        var rosters = {
            away: teamRosterContext(summary, away),
            home: teamRosterContext(summary, home)
        };
        if (!injuries.away && !injuries.home && !rosters.away && !rosters.home) return null;
        return { injuries: injuries, rosters: rosters };
    }
    function teamsMatch(gameLike, away, home) {
        if (!gameLike || !away || !home) return false;
        var awayNames = [gameLike.away_team, gameLike.awayTeam].map(normalizeName);
        var homeNames = [gameLike.home_team, gameLike.homeTeam].map(normalizeName);
        return awayNames.indexOf(normalizeName(away.name)) !== -1 && homeNames.indexOf(normalizeName(home.name)) !== -1;
    }
    function getMarket(game, key) {
        var bookmakers = Array.isArray(game && game.bookmakers) ? game.bookmakers : [];
        for (var b = 0; b < bookmakers.length; b += 1) {
            var markets = Array.isArray(bookmakers[b].markets) ? bookmakers[b].markets : [];
            for (var m = 0; m < markets.length; m += 1) {
                if (markets[m].key === key) return { bookmaker: bookmakers[b], market: markets[m] };
            }
        }
        return null;
    }
    function marketOddsFor(game, away, home) {
        var h2h = getMarket(game, 'h2h');
        var totals = getMarket(game, 'totals');
        if (!h2h || !Array.isArray(h2h.market.outcomes)) return null;
        var awayOutcome = h2h.market.outcomes.filter(function (outcome) { return normalizeName(outcome.name) === normalizeName(away.name); })[0];
        var homeOutcome = h2h.market.outcomes.filter(function (outcome) { return normalizeName(outcome.name) === normalizeName(home.name); })[0];
        if (!awayOutcome || !homeOutcome) return null;
        var totalOutcome = totals && totals.market && Array.isArray(totals.market.outcomes) ? totals.market.outcomes[0] : null;
        return {
            book: h2h.bookmaker.title || h2h.bookmaker.key || 'Sportsbook board',
            updatedAt: game.updated_at || h2h.bookmaker.last_update || null,
            awayPrice: awayOutcome.price,
            homePrice: homeOutcome.price,
            total: totalOutcome && totalOutcome.point != null ? totalOutcome.point : null
        };
    }
    function impliedFromAmerican(price) {
        var n = Number(price);
        if (!Number.isFinite(n) || n === 0) return null;
        return n > 0 ? 100 / (n + 100) : Math.abs(n) / (Math.abs(n) + 100);
    }
    function selectedLiveContext(away, home) {
        if (!away || !home || away.era !== 'current' || home.era !== 'current') return null;
        var espnGame = (state.liveContext.espnEvents || []).filter(function (game) { return teamsMatch(game, away, home); })[0] || null;
        var scheduleGame = (state.liveContext.scheduleGames || []).filter(function (game) { return teamsMatch(game, away, home); })[0] || null;
        var boardGame = (state.liveContext.boardGames || []).filter(function (game) { return teamsMatch(game, away, home); })[0] || null;
        var recentForm = buildRecentForm(away, home);
        var summary = summaryForEvent(espnGame && espnGame.id);
        var extraContext = summaryContext(summary, away, home);
        if (!espnGame && !scheduleGame && !boardGame && !recentForm && !extraContext) return null;
        var odds = boardGame ? marketOddsFor(boardGame, away, home) : null;
        return { espnGame: espnGame, scheduleGame: scheduleGame, boardGame: boardGame, odds: odds, recentForm: recentForm, summary: summary, extraContext: extraContext };
    }
    function completedTeamResult(event, team) {
        if (!event || !event.completed || !team) return null;
        var isAway = normalizeName(event.awayTeam) === normalizeName(team.name);
        var isHome = normalizeName(event.homeTeam) === normalizeName(team.name);
        if (!isAway && !isHome) return null;
        var scored = isAway ? event.awayScore : event.homeScore;
        var allowed = isAway ? event.homeScore : event.awayScore;
        if (!Number.isFinite(scored) || !Number.isFinite(allowed)) return null;
        return {
            date: event.commenceTime,
            opponent: isAway ? event.homeTeam : event.awayTeam,
            scored: scored,
            allowed: allowed,
            won: scored > allowed,
            differential: scored - allowed
        };
    }
    function recentForTeam(team) {
        var games = (state.liveContext.recentEvents || [])
            .map(function (event) { return completedTeamResult(event, team); })
            .filter(Boolean)
            .sort(function (a, b) { return new Date(b.date).getTime() - new Date(a.date).getTime(); })
            .slice(0, 5);
        if (!games.length) return null;
        var wins = games.filter(function (game) { return game.won; }).length;
        var runsFor = games.reduce(function (sum, game) { return sum + game.scored; }, 0);
        var runsAgainst = games.reduce(function (sum, game) { return sum + game.allowed; }, 0);
        return {
            games: games.length,
            wins: wins,
            losses: games.length - wins,
            runsFor: runsFor,
            runsAgainst: runsAgainst,
            runDiff: runsFor - runsAgainst,
            avgFor: round1(runsFor / games.length),
            avgAgainst: round1(runsAgainst / games.length),
            summary: wins + '-' + (games.length - wins) + ', ' + (runsFor - runsAgainst >= 0 ? '+' : '') + (runsFor - runsAgainst) + ' run diff'
        };
    }
    function buildRecentForm(away, home) {
        var awayForm = recentForTeam(away);
        var homeForm = recentForTeam(home);
        if (!awayForm && !homeForm) return null;
        return { away: awayForm, home: homeForm };
    }
    function liveInputsForContext(context) {
        var espnGame = context && context.espnGame;
        var scheduleGame = context && context.scheduleGame;
        var odds = context && context.odds;
        var recentForm = context && context.recentForm;
        var extra = context && context.extraContext;
        var weather = espnGame && espnGame.weather;
        var injuryAvailable = !!(extra && extra.injuries && (extra.injuries.away || extra.injuries.home));
        var rosterAvailable = !!(extra && extra.rosters && extra.rosters.away && extra.rosters.home);
        var bullpenAvailable = !!(extra && ((extra.injuries && ((extra.injuries.away && extra.injuries.away.relieverCount) || (extra.injuries.home && extra.injuries.home.relieverCount))) || (extra.rosters && extra.rosters.away && extra.rosters.home && (extra.rosters.away.relievers || extra.rosters.home.relievers))));
        var startersAvailable = !!(espnGame && espnGame.awayStarter && espnGame.homeStarter);
        var recordsAvailable = !!(espnGame && espnGame.awayRecord && espnGame.homeRecord);
        var recentAvailable = !!(recentForm && recentForm.away && recentForm.home);
        return [
            {
                key: 'scheduleFinals',
                label: 'MLB schedule/finals',
                verified: !!(espnGame || scheduleGame),
                status: (espnGame || scheduleGame) ? ((espnGame && espnGame.completed) || (scheduleGame && scheduleGame.completed) ? 'Final score available' : 'Scheduled game found') : 'Unavailable',
                detail: (espnGame && espnGame.statusDetail) || (scheduleGame && scheduleGame.commence_time ? 'Scheduled ' + new Date(scheduleGame.commence_time).toLocaleString() : 'No matching current MLB game found.')
            },
            {
                key: 'teamRecords',
                label: 'Team records',
                verified: recordsAvailable,
                status: recordsAvailable ? 'Available from ESPN scoreboard' : 'Unavailable',
                detail: recordsAvailable ? espnGame.awayTeam + ' ' + espnGame.awayRecord.summary + ' / ' + espnGame.homeTeam + ' ' + espnGame.homeRecord.summary : 'No verified record match available.'
            },
            {
                key: 'startingPitchers',
                label: 'Probable starters',
                verified: startersAvailable,
                status: startersAvailable ? 'Probable starters available' : 'Unavailable',
                detail: startersAvailable ? espnGame.awayStarter.name + ' vs ' + espnGame.homeStarter.name : 'No confirmed or probable starter match available.'
            },
            {
                key: 'confirmedStarters',
                label: 'Confirmed starter status',
                verified: false,
                status: 'Unavailable',
                detail: startersAvailable ? 'ESPN lists probable starters; confirmed starter status is not connected.' : 'No confirmed starter status match available.'
            },
            {
                key: 'ballpark',
                label: 'Ballpark',
                verified: !!(espnGame && espnGame.venue),
                status: espnGame && espnGame.venue ? 'Ballpark available' : 'Unavailable',
                detail: espnGame && espnGame.venue ? espnGame.venue.name + (espnGame.venue.city ? ', ' + espnGame.venue.city : '') + '.' : 'No verified venue match available.'
            },
            {
                key: 'weather',
                label: 'Weather',
                verified: !!weather,
                status: weather ? 'Available from ESPN scoreboard' : 'Unavailable',
                detail: weather ? [weather.temperature != null ? weather.temperature + 'F' : '', weather.display || '', Number.isFinite(weather.gust) ? 'gust ' + weather.gust + ' mph' : ''].filter(Boolean).join(' / ') : 'No verified weather match available.'
            },
            {
                key: 'sportsbookOdds',
                label: 'Sportsbook odds',
                verified: !!odds,
                status: odds ? 'Available from backend board' : 'Unavailable',
                detail: odds ? odds.book + ' moneyline snapshot; used as market context, not a betting edge.' : 'No verified sportsbook odds match available.'
            },
            {
                key: 'injuryReport',
                label: 'Injury report',
                verified: injuryAvailable,
                status: injuryAvailable ? 'Available from ESPN summary' : 'Unavailable',
                detail: injuryAvailable ? [extra.injuries.away ? espnGame.awayTeam + ': ' + extra.injuries.away.summary : espnGame.awayTeam + ': none listed', extra.injuries.home ? espnGame.homeTeam + ': ' + extra.injuries.home.summary : espnGame.homeTeam + ': none listed'].join(' / ') : 'No verified injury report match available.'
            },
            {
                key: 'recentForm',
                label: 'Recent scoring form',
                status: recentAvailable ? 'Available from ESPN final scores' : 'Unavailable',
                detail: recentAvailable ? 'Last ' + recentForm.away.games + ': ' + recentForm.away.summary + ' / Last ' + recentForm.home.games + ': ' + recentForm.home.summary : 'No verified recent final-score sample matched both teams.',
                verified: recentAvailable
            },
            { key: 'rosterContext', label: 'Roster context', status: rosterAvailable ? 'Available from active roster payload' : 'Unavailable', detail: rosterAvailable ? espnGame.awayTeam + ': ' + extra.rosters.away.summary + ' / ' + espnGame.homeTeam + ': ' + extra.rosters.home.summary : 'No verified player roster list is connected for this matchup.', verified: rosterAvailable },
            backendProjectionInputStatus(),
            { key: 'bullpenContext', label: 'Bullpen context', status: bullpenAvailable ? 'Bullpen injury/depth context available' : 'Unavailable', detail: bullpenAvailable ? 'Derived from ESPN roster/injury context only; workload and availability are not connected.' : 'No verified bullpen depth, workload, or availability feed is connected.', verified: bullpenAvailable },
            (function () {
                var sc = state.liveContext && state.liveContext.statcast;
                var n = sc ? (Object.keys(sc.batter || {}).length + Object.keys(sc.pitcher || {}).length) : 0;
                return { key: 'statcast', label: 'Statcast expected stats', status: n ? 'Available from Baseball Savant' : 'Unavailable', detail: n ? ('Real ' + seasonYear() + ' Statcast expected stats (xwOBA / xERA) loaded for ' + n + ' qualified players.') : 'No Baseball Savant expected-stats feed is connected.', verified: !!n };
            })()
        ];
    }
    function backendProjectionInputStatus() {
        var status = state.backendProjectionStatus;
        if (!status) {
            return { key: 'backendProjection', label: 'Backend live projection', status: 'Not checked', detail: 'Checked after selecting a live board matchup and running the simulator.', verified: false };
        }
        if (status.available) {
            return { key: 'backendProjection', label: 'Backend live projection', status: 'Available', detail: 'Backend projection returned complete source-backed model inputs.', verified: true };
        }
        if (status.reason === 'missing_config') {
            return { key: 'backendProjection', label: 'Backend live projection', status: 'Unavailable', detail: 'Missing backend config: ' + status.missingEnv.join(', ') + '. No backend projection is displayed.', verified: false };
        }
        if (status.reason === 'insufficient_data') {
            return { key: 'backendProjection', label: 'Backend live projection', status: 'Insufficient data', detail: status.detail || 'Backend returned insufficient_data; no backend projection is displayed.', verified: false };
        }
        return { key: 'backendProjection', label: 'Backend live projection', status: 'Unavailable', detail: status.detail || 'Backend live projection is unavailable. No backend projection is displayed.', verified: false };
    }
    function backendProjectionSummary() {
        var status = backendProjectionInputStatus();
        return status.status + ': ' + status.detail;
    }
    function setLiveInputsForMatchup(away, home) {
        state.activeLiveContext = selectedLiveContext(away, home);
        var boardId = state.activeLiveContext && state.activeLiveContext.boardGame && state.activeLiveContext.boardGame.id || null;
        if (state.backendProjectionStatus && state.backendProjectionStatus.gameId !== boardId) state.backendProjectionStatus = null;
        state.liveInputs = liveInputsForContext(state.activeLiveContext);
        state.dataMode = verifiedLiveInputs().length ? 'live' : 'baseline';
    }
    function normalizeBackendProjectionStatus(payload) {
        var provider = payload && payload.provider_status || {};
        var projection = payload && payload.projection || {};
        return {
            checked: true,
            available: !!(projection && projection.projection_available && provider.available),
            reason: provider.reason || (projection.status === 'insufficient_data' ? 'insufficient_data' : null),
            missingEnv: Array.isArray(provider.missing_env) ? provider.missing_env : [],
            gameId: payload && payload.game_id || null,
            gameSource: payload && payload.game_source || null,
            projectionStatus: projection.status || null,
            detail: projection.explanation && projection.explanation.missing_data && Array.isArray(projection.explanation.missing_data.required_missing)
                ? 'Missing model inputs: ' + projection.explanation.missing_data.required_missing.join(', ')
                : ''
        };
    }
    /**
     * BULLPEN_WORKLOAD_LEDGER_20261023 -- recent reliever usage for a single game.
     *
     * The backend ledger (trustmyrecord-backend services/mlbData/mlbPitcherWorkload,
     * GET /api/mlb-data/teams/:id/bullpen, live since 2026-08-11) folds every
     * appearance from statsapi boxscores into per-pitcher availability:
     *   unavailable: 3 apps in 3 days, 4 in 5 days, or 50+ pitches in 2 days
     *   limited:     30+ pitches yesterday, 55+ in 3 days, or 2 apps in 2 days
     * The engine never read it, so a reliever who threw 40 pitches last night was
     * simulated as fully fresh. Current-era clubs only, once per session per club
     * with a 30 minute TTL, and fail-open: no ledger means every arm is rested,
     * exactly the behavior before this layer.
     */
    var BULLPEN_LEDGER_TTL_MS = 1800000;
    function fetchBullpenWorkload(team) {
        if (!workloadV2() || !team || team.era !== 'current') return Promise.resolve(null);
        var abbr = team.abbreviation, teamId = MLB_TEAM_IDS[abbr];
        if (!teamId) return Promise.resolve(null);
        state.liveContext.bullpenWorkload = state.liveContext.bullpenWorkload || {};
        var cached = state.liveContext.bullpenWorkload[abbr];
        if (cached && (Date.now() - (cached.fetchedAt || 0)) < BULLPEN_LEDGER_TTL_MS) return Promise.resolve(cached);
        return fetchJson(apiBaseUrl().replace(/\/+$/, '') + '/mlb-data/teams/' + encodeURIComponent(teamId) + '/bullpen', { cache: 'no-store', timeoutMs: 5000 })
            .then(function (payload) {
                var byId = {};
                (payload && Array.isArray(payload.bullpen) ? payload.bullpen : []).forEach(function (r) {
                    if (!r || !r.mlb_player_id) return;
                    byId[String(r.mlb_player_id)] = {
                        availability: String(r.availability || 'available'),
                        daysRest: r.days_rest == null ? null : Number(r.days_rest),
                        pitchesYesterday: Number(r.pitches_yesterday || 0),
                        pitchesLast3d: Number(r.pitches_last_3d || 0),
                        appsLast3d: Number(r.apps_last_3d || 0)
                    };
                });
                state.liveContext.bullpenWorkload[abbr] = { fetchedAt: Date.now(), byId: byId, count: Object.keys(byId).length };
                return state.liveContext.bullpenWorkload[abbr];
            })
            .catch(function () {
                state.liveContext.bullpenWorkload[abbr] = { fetchedAt: Date.now(), byId: {}, count: 0, error: true };
                return null;
            });
    }
    function bullpenWorkloadOf(team, mlbId) {
        var w = state.liveContext && state.liveContext.bullpenWorkload && team && state.liveContext.bullpenWorkload[team.abbreviation];
        return (w && mlbId && w.byId[String(mlbId)]) || null;
    }
    // Mark the staff from the ledger. Never leaves a club with fewer than two
    // available relievers (the least-used come back first), and never touches
    // tonight's starter. Returns a short note for the inputs panel.
    function evApplyBullpenLedger(side, postseason) {
        if (!workloadV2()) return null;
        var out = [], lim = [];
        side.pitchers.forEach(function (p, i) {
            if (i === 0) return;
            var w = bullpenWorkloadOf(side.team, p.mlbId);
            p._ledger = w || null;
            p._ledgerUnavailable = !!(w && w.availability === 'unavailable');
            p.limited = !!(w && w.availability === 'limited');
            p.unavailable = p._ledgerUnavailable;
            if (p._ledgerUnavailable) out.push(p);
            else if (p.limited) lim.push(p);
        });
        var free = side.pitchers.filter(function (p, i) { return i > 0 && !p.unavailable; });
        if (free.length < 2) {
            out.slice().sort(function (a, b) { return (a._ledger.pitchesLast3d || 0) - (b._ledger.pitchesLast3d || 0); })
                .slice(0, 2 - free.length).forEach(function (p) { p.unavailable = false; p._ledgerUnavailable = false; p.limited = true; });
        }
        // MLB_PEN_REST_20261226: a limited arm really pitches about 1 game in 20, so he sits
        // when at least four arms with no limit are free. He is still listed as limited.
        var easy = side.pitchers.filter(function (p, i) { return i > 0 && !p.unavailable && !p.limited; });
        if (easy.length >= 4 && !postseason) {
            side.pitchers.forEach(function (p, i) { if (i > 0 && p.limited) p.unavailable = true; });
        }
        side.ledgerNote = (out.length || lim.length) ? {
            unavailable: out.filter(function (p) { return p._ledgerUnavailable; }).map(function (p) { return p.name; }),
            limited: side.pitchers.filter(function (p, i) { return i > 0 && p.limited; }).map(function (p) { return p.name; })
        } : null;
        return side.ledgerNote;
    }
    function fetchBackendProjectionStatus(context) {
        var boardGame = context && context.boardGame;
        if (!boardGame || !boardGame.id) {
            state.backendProjectionStatus = null;
            return Promise.resolve(null);
        }
        return fetchJson(apiBaseUrl().replace(/\/+$/, '') + '/mlb-simulator/mlb/projection/' + encodeURIComponent(boardGame.id), { cache: 'no-store' })
            .then(function (payload) {
                state.backendProjectionStatus = normalizeBackendProjectionStatus(payload);
                state.liveInputs = liveInputsForContext(state.activeLiveContext);
                state.dataMode = verifiedLiveInputs().length ? 'live' : 'baseline';
                renderDataModeStatus();
                return state.backendProjectionStatus;
            })
            .catch(function (error) {
                // BACKEND_PROJECTION_404_20260817: this route is not deployed
                // on the API (every /mlb-simulator/mlb/projection/... path
                // returns 404, including the bare base path), so the check
                // failed on every run and the readout printed the raw status:
                // "Backend live projection UNAVAILABLE: HTTP 404". The
                // simulator computes entirely client-side and never needed it,
                // so an absent route is "not offered here", not a fault -- and
                // a bare HTTP code is developer output, not a user-facing
                // sentence. The call is left in place so this lights up on its
                // own if the endpoint is ever shipped.
                var msg = (error && error.message) || '';
                var absent = /\b404\b/.test(msg);
                state.backendProjectionStatus = {
                    checked: true,
                    available: false,
                    reason: absent ? 'not_deployed' : 'request_failed',
                    missingEnv: [],
                    gameId: boardGame.id,
                    detail: absent
                        ? 'Not offered on this deployment. The simulation above is computed in full without it.'
                        : 'The backend projection service did not respond. The simulation above is computed in full without it.'
                };
                state.liveInputs = liveInputsForContext(state.activeLiveContext);
                state.dataMode = verifiedLiveInputs().length ? 'live' : 'baseline';
                renderDataModeStatus();
                return state.backendProjectionStatus;
            });
    }

    // STATCAST_PROJECTION_20260624 (Phase 6b): regress a starter's results-based ERA
    // toward his Statcast xERA, which strips luck/sequencing and is more predictive of
    // future run prevention. Population-centered (xERA ~ ERA league-wide) so it shifts
    // individual matchups toward true talent without moving league-average runs. Falls
    // back to raw ERA when the pitcher has no qualified Statcast line.
    function effectivePitcherEra(starter) {
        var era = Number(starter && starter.era);
        if (!Number.isFinite(era)) return null;
        var sc = starter && starter.mlbId ? cachedStatcast(starter.mlbId, 'pitcher') : null;
        if (sc && Number.isFinite(sc.xera) && sc.xera > 0) return era * 0.55 + sc.xera * 0.45;
        return era;
    }
    function starterEraAdjustment(starter) {
        var era = effectivePitcherEra(starter);
        if (!Number.isFinite(era)) return 0;
        return clamp((era - 4.2) * 0.16, -0.32, 0.48);
    }
    function selectedPitcherRunAdjustment(pitcher) {
        if (!pitcher) return 0;
        return clamp((100 - pitcher.quality) * 0.022, -0.45, 0.48);
    }
    function selectedPitcherStrengthAdjustment(pitcher) {
        if (!pitcher) return 0;
        return clamp((pitcher.quality - 100) * 0.24, -4.2, 5.4);
    }
    /**
     * STARTER_RESIDUAL_20260827 -- price the starter as a DIFFERENCE, once.
     *
     * The shipped model adds the starter's absolute rating to a team rating that
     * already contains him, and it does so three times over:
     *
     *   expectedRunsFor() uses the opponent's season runPrevention, which is a
     *     team pitching number and therefore already includes his rotation
     *   selectedPitcherRunAdjustment adds  (era - 4.30) * 0.264 runs
     *   starterEraAdjustment adds          (era - 4.20) * 0.160 runs
     *   selectedPitcherStrengthAdjustment adds (4.30 - era) * 2.88 strength
     *
     * The two run terms are different spellings of one input on one anchor. A
     * 2.20 ERA starter moves the opponent's anchor by 0.77 runs between them,
     * against a real ace-versus-average gap of roughly a third of a run, and
     * then moves the win probability again through strength. The holdout agrees:
     * withholding the named starter and changing nothing else is worth 1.64
     * points of Brier skill (-0.85% to +0.79%).
     *
     * The residual formulation asks the only question that is not already
     * answered by the team rating: how much better or worse is THIS starter than
     * the man the team's season pitching number assumes? A league-average
     * starter on a league-average rotation is worth nothing, by construction,
     * which is what makes it safe to add to a rating that already prices the
     * rotation.
     *
     * It is then scaled by the share of the game he is expected to pitch, since
     * a starter who goes four innings cannot deliver a full start's worth of
     * anything, and the innings he does not throw belong to a bullpen the team
     * rating already prices separately.
     *
     * Off unless a weight is supplied.
     */
    /**
     * STARTER_CHANNELS_20260827 -- switch off the starter's PROBABILITY channels
     * while leaving him in the simulated game.
     *
     * "Identity only" is a real and separate arm of the experiment: the named
     * starter still pitches in the plate-appearance engine and still appears in
     * the box score, but contributes nothing to the run anchor or team strength.
     * It separates "does knowing who starts help the forecast" from "does the
     * way we PRICE him help the forecast", which the holdout cannot otherwise
     * tell apart.
     */
    function starterChannelsOff() {
        return (typeof window !== 'undefined') && window.TMR_MLB_STARTER_CHANNELS === 'none';
    }
    function starterResidualWeight() {
        var w = (typeof window !== 'undefined') ? Number(window.TMR_MLB_STARTER_RESIDUAL) : 0;
        return Number.isFinite(w) && w > 0 ? w : 0;
    }
    function starterResidual(pitcher, defenceTeam) {
        // Quality points this starter is above the rotation his own club's
        // season pitching rating already assumes.
        var q = Number(pitcher && pitcher.quality);
        if (!Number.isFinite(q)) return 0;
        var baseline = Number(defenceTeam && defenceTeam.startingPitching);
        if (!Number.isFinite(baseline)) baseline = 100;
        return q - baseline;
    }
    /** Share of a nine-inning game this starter is expected to be responsible for. */
    function starterShare(pitcher, defenceTeam) {
        var info = evStarterOuts(pitcher, defenceTeam);
        var outs = info && Number.isFinite(info.outs) ? info.outs : 16;
        return clamp(outs / 27, 0.12, 0.85);
    }
    function starterResidualRunAdjustment(pitcher, defenceTeam) {
        var w = starterResidualWeight();
        if (!w) return 0;
        // Negative because a BETTER starter (positive residual) means FEWER runs
        // for the side batting against him.
        return clamp(-starterResidual(pitcher, defenceTeam) * w * starterShare(pitcher, defenceTeam),
            -0.60, 0.60);
    }
    function starterResidualStrengthAdjustment(pitcher, ownTeam) {
        var w = starterResidualWeight();
        if (!w) return 0;
        // The same residual, converted once to the strength scale. The constant
        // is the shipped 0.24-per-quality-point lever; only the quantity it is
        // applied to changes, from an absolute rating to a difference.
        return clamp(starterResidual(pitcher, ownTeam) * 0.24 * starterShare(pitcher, ownTeam),
            -4.2, 5.4);
    }
    function recordStrengthAdjustment(record) {
        if (!record || !Number.isFinite(record.pct)) return 0;
        return clamp((record.pct - 0.5) * 9, -3.5, 3.5);
    }
    function injuryStrengthPenalty(report) {
        if (!report) return 0;
        return clamp((report.ilCount * 0.32) + (report.dayToDay * 0.12) + (report.relieverCount * 0.12), 0, 2.8);
    }
    function simulate(away, home, context, seedSalt, allowUpset, simWeatherKey, simOpts) {
        // POSTSEASON_MODE_20261001: simOpts is optional and only ever passed by the
        // postseason paths: { postseason, awayPitcher, homePitcher, wpSamples,
        // skipTodayWeather }. Regular season calls pass nothing and run exactly
        // as before.
        simOpts = simOpts || {};
        var simWeather = simWeatherByKey(simWeatherKey || 'clear');
        // MLB_DOME_WEATHER_20261030: a chosen condition only reaches the field when
        // the home park is open air. Tropicana Field is a fixed dome and the seven
        // retractable roofs close for rain, wind, heat and cold, so a "Heavy Rain"
        // game in Tampa Bay no longer gets a rain delay or a suspension.
        var roofNote = '';
        if (simWeather.key !== 'clear' && simWeather.key !== 'cloudy' && home && COVERED_PARKS[home.abbreviation] && home.era !== 'historical') {
            roofNote = 'Roof: ' + home.name + ' play under a ' + COVERED_PARKS[home.abbreviation] + ', so the chosen ' + simWeather.label.toLowerCase() + ' condition does not apply.';
            simWeather = simWeatherByKey('clear');
        }
        if (simOpts.labWx && !(home && COVERED_PARKS[home.abbreviation] && home.era !== 'historical')) simWeather = wxFromLevers(home, simWeather, simOpts.labWx);
        // Home-field run environment (Layer 3 calibration). HOME_FIELD_HOME_BONUS +
        // HOME_FIELD_AWAY_BONUS is held CONSTANT (= 0.32) so total runs/game and
        // league runs/team are unchanged; only the home/away split shifts. Shifting
        // toward home raises the simulated home win % toward the real 2025 baseline
        // (54.3%) while keeping the realized home/away run gap near reality (real
        // 2025: home 4.489 vs away 4.404). Reaching the full 54.3% via runs alone
        // would over-inflate the split, so this targets the realistic split; the
        // residual home edge is a last-at-bat/leverage effect (future layer).
        var evenField = (HOME_FIELD_AWAY_BONUS + HOME_FIELD_HOME_BONUS) / 2;
        var awayRuns = expectedRunsFor(away, home, labNeutral ? evenField : HOME_FIELD_AWAY_BONUS);
        var homeRuns = expectedRunsFor(home, away, labNeutral ? evenField : HOME_FIELD_HOME_BONUS);
        var liveFactors = [];
        if (roofNote) liveFactors.push(roofNote);
        var awayPitcherPre = simOpts.awayPitcher || selectedPitcher('away', away, context);
        var homePitcherPre = simOpts.homePitcher || selectedPitcher('home', home, context);
        var homePitcherHand = homePitcherPre && homePitcherPre.mlbId ? pitchHandOf(homePitcherPre.mlbId) : null;
        var awayPitcherHand = awayPitcherPre && awayPitcherPre.mlbId ? pitchHandOf(awayPitcherPre.mlbId) : null;
        var awayOps = teamLiveOpsFactor(away, homePitcherHand);
        var homeOps = teamLiveOpsFactor(home, awayPitcherHand);
        if (awayOps) {
            awayRuns = clamp(awayRuns * awayOps.factor, 1.7, 9.4);
            liveFactors.push('Live offense from real ' + seasonYear() + ' hitter OPS' + (awayOps.vsHand && awayOps.splitCount ? (' vs ' + awayOps.vsHand + 'HP (' + awayOps.splitCount + ' of ' + awayOps.sampleSize + ' slots using split)') : '') + ': ' + away.abbreviation + ' top-9 mean OPS ' + awayOps.meanOps.toFixed(3) + ' applies a ' + Math.round((awayOps.factor - 1) * 100) + '% run-environment factor.');
        }
        if (homeOps) {
            homeRuns = clamp(homeRuns * homeOps.factor, 1.7, 9.4);
            liveFactors.push('Live offense from real ' + seasonYear() + ' hitter OPS' + (homeOps.vsHand && homeOps.splitCount ? (' vs ' + homeOps.vsHand + 'HP (' + homeOps.splitCount + ' of ' + homeOps.sampleSize + ' slots using split)') : '') + ': ' + home.abbreviation + ' top-9 mean OPS ' + homeOps.meanOps.toFixed(3) + ' applies a ' + Math.round((homeOps.factor - 1) * 100) + '% run-environment factor.');
        }
        var awayBullpen = teamLiveBullpenFactor(away);
        var homeBullpen = teamLiveBullpenFactor(home);
        function bullpenRateNote(label, factor) {
            var parts = [];
            if (Number.isFinite(factor.meanK9)) parts.push('K/9 ' + factor.meanK9.toFixed(2));
            if (Number.isFinite(factor.meanBb9)) parts.push('BB/9 ' + factor.meanBb9.toFixed(2));
            if (Number.isFinite(factor.meanHr9)) parts.push('HR/9 ' + factor.meanHr9.toFixed(2));
            return parts.length ? ' (' + parts.join(', ') + ')' : '';
        }
        if (homeBullpen) {
            awayRuns = clamp(awayRuns - homeBullpen.adjustment, 1.7, 9.4);
            liveFactors.push('Live bullpen from real ' + seasonYear() + ' reliever stats: ' + home.abbreviation + ' mean reliever ERA ' + homeBullpen.meanEra.toFixed(2) + bullpenRateNote('home', homeBullpen) + ' (n=' + homeBullpen.sampleSize + ') adjusts opponent runs by ' + (homeBullpen.adjustment > 0 ? '-' : '+') + Math.abs(homeBullpen.adjustment).toFixed(2) + '.');
        }
        if (awayBullpen) {
            homeRuns = clamp(homeRuns - awayBullpen.adjustment, 1.7, 9.4);
            liveFactors.push('Live bullpen from real ' + seasonYear() + ' reliever stats: ' + away.abbreviation + ' mean reliever ERA ' + awayBullpen.meanEra.toFixed(2) + bullpenRateNote('away', awayBullpen) + ' (n=' + awayBullpen.sampleSize + ') adjusts opponent runs by ' + (awayBullpen.adjustment > 0 ? '-' : '+') + Math.abs(awayBullpen.adjustment).toFixed(2) + '.');
        }
        var awayPitcher = awayPitcherPre;
        var homePitcher = homePitcherPre;
        var beforeStarters = { away: awayRuns, home: homeRuns };
        // STARTER_RESIDUAL_20260827: one formulation or the other, never both.
        if (starterChannelsOff()) {
            // He pitches, he appears in the box score, he prices nothing.
        } else if (starterResidualWeight()) {
            awayRuns = clamp(awayRuns + starterResidualRunAdjustment(homePitcher, home), 1.8, 9.4);
            homeRuns = clamp(homeRuns + starterResidualRunAdjustment(awayPitcher, away), 1.8, 9.4);
        } else {
            awayRuns = clamp(awayRuns + selectedPitcherRunAdjustment(homePitcher), 1.9, 9.4);
            homeRuns = clamp(homeRuns + selectedPitcherRunAdjustment(awayPitcher), 1.9, 9.4);
            awayRuns = clamp(awayRuns + starterEraAdjustment(homePitcher), 1.8, 9.2);
            homeRuns = clamp(homeRuns + starterEraAdjustment(awayPitcher), 1.8, 9.2);
        }
        // Capture what actually reached the run inputs, including any bounds.
        var starterRunStep = { away: awayRuns - beforeStarters.away, home: homeRuns - beforeStarters.home };
        var parkFactor = parkRunFactor(home);
        if (parkFactor !== 1) {
            awayRuns = clamp(awayRuns * parkFactor, 1.8, 9.2);
            homeRuns = clamp(homeRuns * parkFactor, 1.8, 9.2);
            liveFactors.push('Park factor: ' + home.name + ' home environment adjusts the run model by ' + Math.round((parkFactor - 1) * 100) + '%.');
        }
        // DEFENSE_OAA_20260624: each club's fielding (Statcast team OAA) suppresses or
        // inflates the opponent's expected runs. League-centered so it is calibration-
        // neutral; only applies when the Savant OAA feed loaded for the team.
        var awayDef = defenseRunAdjustment(home), homeDef = defenseRunAdjustment(away);
        if (awayDef !== 0) awayRuns = clamp(awayRuns + awayDef, 1.7, 9.4);
        if (homeDef !== 0) homeRuns = clamp(homeRuns + homeDef, 1.7, 9.4);
        if (awayDef !== 0 || homeDef !== 0) {
            liveFactors.push('Defense (Statcast team OAA ' + seasonYear() + '): ' + home.abbreviation + ' ' + (teamOaaFor(home) > 0 ? '+' : '') + teamOaaFor(home) + ' OAA, ' + away.abbreviation + ' ' + (teamOaaFor(away) > 0 ? '+' : '') + teamOaaFor(away) + ' OAA adjust opponent runs accordingly.');
        }
        var awayStrength = strength(away);
        var homeStrength = strength(home) + 1.7;
        if (starterChannelsOff()) {
            // see STARTER_CHANNELS_20260827
        } else if (starterResidualWeight()) {
            awayStrength += starterResidualStrengthAdjustment(awayPitcher, away);
            homeStrength += starterResidualStrengthAdjustment(homePitcher, home);
        } else {
            awayStrength += selectedPitcherStrengthAdjustment(awayPitcher);
            homeStrength += selectedPitcherStrengthAdjustment(homePitcher);
        }
        if (awayPitcher && homePitcher) {
            var awayHandLabel = awayPitcherHand ? ' (' + awayPitcherHand + 'HP)' : '';
            var homeHandLabel = homePitcherHand ? ' (' + homePitcherHand + 'HP)' : '';
            liveFactors.push('Starting Pitchers: ' + away.name + ': ' + awayPitcher.name + awayHandLabel + ' (' + awayPitcher.source + ', ' + (awayPitcher.verified ? 'verified probable' : 'modeled input') + '); ' + home.name + ': ' + homePitcher.name + homeHandLabel + ' (' + homePitcher.source + ', ' + (homePitcher.verified ? 'verified probable' : 'modeled input') + ').');
        }
        if (awayPitcher && homePitcher && Math.abs(awayPitcher.quality - homePitcher.quality) >= 7) {
            liveFactors.push('Starting pitching matchup: ' + (awayPitcher.quality > homePitcher.quality ? awayPitcher.name : homePitcher.name) + ' grades higher in this simulator profile and moves the run projection.');
        }
        if (context && context.espnGame) {
            awayStrength += recordStrengthAdjustment(context.espnGame.awayRecord);
            homeStrength += recordStrengthAdjustment(context.espnGame.homeRecord);
            if (context.espnGame.awayRecord && context.espnGame.homeRecord) {
                liveFactors.push('Team records: ' + away.abbreviation + ' ' + context.espnGame.awayRecord.summary + ', ' + home.abbreviation + ' ' + context.espnGame.homeRecord.summary + '.');
            }
            if (context.espnGame.venue) {
                liveFactors.push('Ballpark context: ' + context.espnGame.venue.name + ' is verified from ESPN.');
            }
            if (context.espnGame.weather) {
                var weather = context.espnGame.weather;
                var weatherAdjustment = weatherRunAdjustment(weather);
                awayRuns = clamp(awayRuns + weatherAdjustment, 1.8, 9.2);
                homeRuns = clamp(homeRuns + weatherAdjustment, 1.8, 9.2);
                liveFactors.push('Weather context from ESPN: ' + [weather.temperature != null ? weather.temperature + 'F' : '', weather.display || '', Number.isFinite(weather.gust) ? 'gust ' + weather.gust + ' mph' : ''].filter(Boolean).join(' / ') + '.');
            }
        }
        if (away && away.era === 'current' && home && home.era === 'current' && state.liveContext.todaySchedule && Array.isArray(state.liveContext.todaySchedule.games)) {
            var mlbGames = state.liveContext.todaySchedule.games;
            if (!simOpts.skipTodayWeather && (!context || !context.espnGame || !context.espnGame.weather)) {
                var mlbWeather = todaysWeatherForTeam(mlbGames, home);
                if (mlbWeather) {
                    var mlbAdj = weatherRunAdjustment(mlbWeather);
                    awayRuns = clamp(awayRuns + mlbAdj, 1.8, 9.2);
                    homeRuns = clamp(homeRuns + mlbAdj, 1.8, 9.2);
                    liveFactors.push('Weather from MLB schedule: ' + [mlbWeather.temperature != null ? mlbWeather.temperature + 'F' : '', mlbWeather.display, mlbWeather.wind ? 'wind ' + mlbWeather.wind : ''].filter(Boolean).join(' / ') + '.');
                }
            }
            if (!simOpts.skipTodayWeather && (!context || !context.espnGame || !context.espnGame.venue)) {
                var mlbVenue = todaysVenueForTeam(mlbGames, home);
                if (mlbVenue) liveFactors.push('Ballpark from MLB schedule: ' + mlbVenue.name + '.');
            }
            if (!context || !context.espnGame || !context.espnGame.awayRecord || !context.espnGame.homeRecord) {
                var awayRec = todaysRecordForTeam(mlbGames, away);
                var homeRec = todaysRecordForTeam(mlbGames, home);
                if (awayRec) awayStrength += recordStrengthAdjustment(awayRec);
                if (homeRec) homeStrength += recordStrengthAdjustment(homeRec);
                if (awayRec && homeRec) {
                    liveFactors.push('Team records from MLB schedule: ' + away.abbreviation + ' ' + awayRec.summary + ' (' + (awayRec.pct * 100).toFixed(1) + '%), ' + home.abbreviation + ' ' + homeRec.summary + ' (' + (homeRec.pct * 100).toFixed(1) + '%).');
                }
            }
        }
        if (context && context.extraContext && context.extraContext.injuries) {
            var awayInjuries = context.extraContext.injuries.away;
            var homeInjuries = context.extraContext.injuries.home;
            if (awayInjuries) awayStrength -= injuryStrengthPenalty(awayInjuries);
            if (homeInjuries) homeStrength -= injuryStrengthPenalty(homeInjuries);
            if (awayInjuries || homeInjuries) {
                liveFactors.push('ESPN injury report: ' + away.abbreviation + ' ' + (awayInjuries ? awayInjuries.summary : 'none listed') + '; ' + home.abbreviation + ' ' + (homeInjuries ? homeInjuries.summary : 'none listed') + '.');
            }
        }
        if (away && away.era === 'current' && home && home.era === 'current' && state.liveContext.teamInjured) {
            var awayInj = state.liveContext.teamInjured[away.abbreviation];
            var homeInj = state.liveContext.teamInjured[home.abbreviation];
            function injSummary(list) {
                if (!Array.isArray(list) || !list.length) return null;
                var short = list.filter(function (p) { return /\b(7|10|15)-Day\b/i.test(p.status); });
                var bucket = short.length ? short : list;
                var top = bucket.slice(0, 3).map(function (p) { return p.name + ' (' + p.position + ', ' + p.status + ')'; });
                return bucket.length + ' listed: ' + top.join('; ') + (bucket.length > 3 ? '; ...' : '');
            }
            var awayInjLine = injSummary(awayInj);
            var homeInjLine = injSummary(homeInj);
            if (awayInjLine || homeInjLine) {
                liveFactors.push('MLB injury list: ' + away.abbreviation + ' ' + (awayInjLine || 'none current') + '; ' + home.abbreviation + ' ' + (homeInjLine || 'none current') + '.');
            }
        }
        if (context && context.extraContext && context.extraContext.rosters && context.extraContext.rosters.away && context.extraContext.rosters.home) {
            liveFactors.push('ESPN summary roster context was detected but is not used for current-team player rows; player identities require the MLB active roster endpoint.');
        }
        if (context && context.extraContext && context.extraContext.injuries && ((context.extraContext.injuries.away && context.extraContext.injuries.away.relieverCount) || (context.extraContext.injuries.home && context.extraContext.injuries.home.relieverCount))) {
            liveFactors.push('Bullpen context is limited to reliever injury listings; live workload and availability are not connected.');
        }
        if (context && context.recentForm) {
            if (context.recentForm.away) {
                awayRuns = clamp(awayRuns + clamp((context.recentForm.away.avgFor - 4.4) * 0.08, -0.28, 0.28), 1.7, 9.2);
                awayStrength += clamp(context.recentForm.away.runDiff * 0.12, -2.5, 2.5);
            }
            if (context.recentForm.home) {
                homeRuns = clamp(homeRuns + clamp((context.recentForm.home.avgFor - 4.4) * 0.08, -0.28, 0.28), 1.7, 9.2);
                homeStrength += clamp(context.recentForm.home.runDiff * 0.12, -2.5, 2.5);
            }
            if (context.recentForm.away && context.recentForm.home) {
                liveFactors.push('Recent scoring form from ESPN finals: ' + away.abbreviation + ' ' + context.recentForm.away.summary + '; ' + home.abbreviation + ' ' + context.recentForm.home.summary + '.');
            }
        }
        // Real MLB single-game win probability almost never leaves ~[0.30, 0.70];
        // even the best vs worst club tops out near 68%. Blend a gentle logistic
        // (team-strength driven) with a Pythagorean expectation from the projected
        // run environment so the displayed win % tracks the simulated box scores
        // instead of drifting away from them, then clamp to a realistic band.
        var homeLogistic = 1 / (1 + Math.exp(-(((homeRuns - awayRuns) * 0.42) + ((homeStrength - awayStrength) * 0.020))));
        var homePythagExp = Math.pow(homeRuns, 1.83);
        var awayPythagExp = Math.pow(awayRuns, 1.83);
        var homePythag = (homePythagExp + awayPythagExp) > 0 ? homePythagExp / (homePythagExp + awayPythagExp) : 0.5;
        var homeWin = clamp((homeLogistic * 0.5) + (homePythag * 0.5), 0.28, 0.72);
        // MODEL_VS_MARKET_20260623: capture the no-vig market-implied win % (research
        // context only, never presented as a betting edge).
        var marketWin = null;
        // See MARKET_MODE_20260827 on state.marketMode. In pure mode the board is
        // not consulted at all, even when it is sitting right there in context.
        // NO_MARKET_INPUT_20261101 -- Nima: "no odds as a variable". The
        // market-informed mode (22% of the posted total into the run environment)
        // is gone; no sportsbook price or total may reach any simulator input.
        // The market is a yardstick to grade against, never an input.
        var marketAllowed = false;
        var marketInfluence = {
            mode: state.marketMode,
            // The win probability takes nothing from the market: see
            // DEAD_MONEYLINE_BLEND_20260827 below. Kept in the shape so a consumer
            // can assert on it rather than infer from an absent field.
            appliedToWinProbability: false,
            moneylineShownForComparison: false,
            appliedToRunEnvironment: false,
            book: null,
            snapshotAt: null,
            winProbabilityWeight: 0,
            runEnvironmentWeight: 0
        };
        if (marketAllowed && context && context.odds) {
            marketInfluence.book = context.odds.book || null;
            marketInfluence.snapshotAt = context.odds.updatedAt || null;
            var awayImp = impliedFromAmerican(context.odds.awayPrice);
            var homeImp = impliedFromAmerican(context.odds.homePrice);
            if (awayImp != null && homeImp != null) {
                var noVigHome = homeImp / (homeImp + awayImp);
                marketWin = { awayPct: awayImp / (awayImp + homeImp), homePct: noVigHome, book: context.odds.book, awayPrice: context.odds.awayPrice, homePrice: context.odds.homePrice };
                // DEAD_MONEYLINE_BLEND_20260827 -- removed, because it did nothing.
                //
                // This line used to read
                //     homeWin = clamp((homeWin * 0.85) + (noVigHome * 0.15), 0.17, 0.83);
                // and it was measurably inert: roughly seventy lines below, homeWin is
                // overwritten outright by the plate-appearance Monte Carlo
                //     homeWin = clamp(simHomeWin, 0.05, 0.95)
                // so every trace of the moneyline was discarded before anything read it.
                // It has been dead since the event engine became the source of the win
                // probability. Deleting it changes no output; keeping it would have meant
                // a market-influence disclosure that named a blend which never happened.
                //
                // The no-vig market price is still captured in marketWin and still shown
                // beside the model's own number. That is a comparison, not an input.
                marketInfluence.moneylineShownForComparison = true;
                liveFactors.push('Market comparison: the no-vig ' + context.odds.book
                    + ' moneyline is displayed beside this projection'
                    + (context.odds.updatedAt ? ' (snapshot ' + context.odds.updatedAt + ')' : '')
                    + '. It is not blended into the win probability.');
            }
        }
        var volatility = clamp((away.volatility + home.volatility) / 2, 0.92, 1.16);
        var spread = round1(1.1 * volatility);
        var totalRuns = awayRuns + homeRuns;
        var rosterContext = rostersForTeams(away, home, context);
        // REAL_TOTAL_RECENTER_20260629: on REAL matchups (live season data loaded) the
        // stacked live adjustments (OPS, pitcher true-talent regression, park, defense)
        // net ~+0.35 runs hot vs actual scoring (backtest n=60: pred 9.50 vs actual 9.15,
        // season 8.96). Scale both clubs equally so the total recenters toward reality
        // while the calibrated run DIFFERENCE (and win %) is untouched. Gated on real
        // season data, so synthetic teams / the offline calibration gate are unaffected.
        if (teamSeasonPythag(away) != null && teamSeasonPythag(home) != null) {
            awayRuns = clamp(awayRuns * 0.955, 1.6, 9.4);
            homeRuns = clamp(homeRuns * 0.955, 1.6, 9.4);
        }
        // REAL_RSRA_BLEND_20260630: blend each club's expected runs toward the matchup-runs
        // estimate from REAL pre-game season RS/RA (oRS/g * dRA/g / leagueRS/g). The
        // OPS+ratings run model under/over-rated several teams' offense vs their actual
        // scoring (team-reproduction audit: MIA -1.0 RS/g, PIT -1.2, LAD +0.8). This pulls
        // team run output toward reality while the engine term keeps the selected-starter
        // matchup. Data = state.liveContext.teamSeason (pre-game season-to-date: current
        // standings live; injected as-of-game-date in backtest -> no look-ahead). Gated on
        // real season data so the synthetic-team calibration gate is unaffected.
        var rExpA = teamRealRunExp(away, home), rExpH = teamRealRunExp(home, away);
        if (rExpA != null && rExpH != null) {
            var RSRA_W = (typeof window !== 'undefined' && window.__RSRA_W != null) ? window.__RSRA_W : 0.40;
            awayRuns = clamp(awayRuns * (1 - RSRA_W) + rExpA * RSRA_W, 1.6, 9.4);
            homeRuns = clamp(homeRuns * (1 - RSRA_W) + rExpH * RSRA_W, 1.6, 9.4);
        }
        // MLB_TOTALS_20261207: move both clubs by the same amount to the expected total, so the
        // projected margin, and with it the winner side of the model, stays what it was.
        var gameTotal = expectedTotal(away, home, awayPitcher, homePitcher, simOpts);
        if (gameTotal != null) {
            var totalShift = Math.max((gameTotal - awayRuns - homeRuns) / 2, 1.6 - Math.min(awayRuns, homeRuns));
            awayRuns += totalShift;
            homeRuns += totalShift;
        }
        // WEATHER_RUNS_20261226: both clubs hit in the same air, so each moves in proportion.
        var weatherRuns = wxRuns(home, simWeather);
        if (weatherRuns) {
            var weatherScale = Math.max(0.6, 1 + weatherRuns / (awayRuns + homeRuns));
            awayRuns *= weatherScale;
            homeRuns *= weatherScale;
        }
        var eventInputs = buildEventInputs(away, home, awayPitcher, homePitcher, awayRuns, homeRuns, rosterContext, simWeather, simOpts.postseason || null);
        // ONE_STORY_20261224: the season prior used to be blended into the win % after the
        // games were played, so the win %, the projected runs and the spread could name
        // different sides. A short pilot now reads the win % of these inputs, and the prior is
        // applied to the expected runs (equal and opposite, so the total holds) BEFORE the real
        // games are played. Everything shown then comes from one set of simulated games. Our own
        // numbers only: no sportsbook price is read here or anywhere in this model.
        var requestedSamples = Number(simOpts.wpSamples) > 0 ? Number(simOpts.wpSamples) : null;
        var seasonPrior = seasonPriorHomeWin(away, home);
        var priorInRuns = seasonPrior != null && !(requestedSamples && requestedSamples < 50);
        if (priorInRuns) {
            // STEADY_AVERAGE_20261227: the pilot used to be drawn fresh from every click's seed, and
            // its 600 game sampling error moved the inputs of all 10,000 games behind it, so the
            // average wandered up to 3 points between runs of the same matchup. It is now the same
            // stream for a matchup on every run, and deeper, so runs differ only by their own games.
            var pilotKey = away.abbr + '@' + home.abbr;
            var pilotGames = state.simulationCount > 1 ? 100
                : (requestedSamples || Number(state.wpSamples) || 2000) >= 2000 ? 2000 : 600;
            if (state.simulationCount > 1) pilotKey += '|' + seedSalt;
            var pilotWin = clamp(eventWinProbability(eventInputs, pilotGames, null,
                seededRandom(seededHash('pilot|' + pilotKey)),
                seededRandom(seededHash('bbpilot|' + pilotKey))), 0.05, 0.95);
            var targetWin = pilotWin * 0.70 + seasonPrior * 0.30;
            var marginShift = (logOdds(targetWin) - logOdds(pilotWin)) / LOG_ODDS_PER_RUN;
            awayRuns = clamp(awayRuns - marginShift / 2, 1.6, 9.4);
            homeRuns = clamp(homeRuns + marginShift / 2, 1.6, 9.4);
            eventInputs = buildEventInputs(away, home, awayPitcher, homePitcher, awayRuns, homeRuns, rosterContext, simWeather, simOpts.postseason || null);
        }
        // BULLPEN_WORKLOAD_LEDGER_20261023: say which arms recent work took away.
        [[away, eventInputs.awaySide], [home, eventInputs.homeSide]].forEach(function (pair) {
            var n = pair[1] && pair[1].ledgerNote;
            if (!n) return;
            var parts = [];
            if (n.unavailable.length) parts.push('unavailable after recent heavy use: ' + n.unavailable.join(', '));
            if (n.limited.length) parts.push('worked hard lately, about an inning at most and only if needed: ' + n.limited.join(', '));
            if (parts.length) liveFactors.push(pair[0].name + ' bullpen (recent workload, MLB game logs): ' + parts.join('; ') + '.');
        });
        if (simOpts.postseason) {
            liveFactors.push('Postseason mode: ' + (simOpts.postseason.label || 'playoff game') + '. Playoff settings: a shorter starter leash, a top heavy bullpen with the best arms in high leverage'
                + (simOpts.postseason.elimination ? ', and a closer who can get more than three outs in this elimination game' : '') + '.');
        }
        // Win probability is the simulated frequency from the same plate-appearance
        // engine that produces the box score, so the displayed win % and the box
        // scores are one consistent model. The run-based blend above is the fallback.
        // WP_PRECISION_20260622: a single 90/300-game sample carries ~3-5% Bernoulli
        // sampling error, so the displayed win % visibly wobbled between identical
        // runs. The PA engine is cheap, so sample far more games (single run 2000,
        // batched aggregate runs 200) to cut that standard error to ~1%. This only
        // sharpens the win-probability estimate; it does not change the box score or
        // run model, so calibration is unaffected.
        // SIM_DEPTH_20260827: how many games the win probability is sampled from.
        //
        // The Monte Carlo standard error is about 1/(2*sqrt(n)) in points, so 200
        // games carry roughly 3.5 points of sampling error, 2,000 carry 1.1, and
        // 10,000 carry half a point. That is a real product choice -- a visitor
        // comparing two lineups needs the difference between them to be larger
        // than the noise in the estimate -- so it is exposed rather than buried.
        //
        // A batch of aggregate runs still defaults to the shallow sample, because
        // the batch itself is already averaging over many games.
        var wpSamples = Number(simOpts.wpSamples) > 0 ? Number(simOpts.wpSamples) : state.simulationCount > 1
            // A batch is already averaging over many games, so it keeps the
            // shallow sample however deep a single run is set to. Otherwise a
            // hundred runs at ten thousand games each is a million simulated
            // games for a number the batch was going to average away anyway.
            ? Math.min(Number(state.wpSamples) || 200, 200)
            : (Number(state.wpSamples) > 0 ? Number(state.wpSamples) : 2000);
        var simStats = {};
        // Own stream, derived from the same seed. See
        // REPRODUCIBLE_WIN_PROBABILITY_20260827 on eventWinProbability.
        var wpRandom = seedSalt === undefined || seedSalt === null || seedSalt === ''
            ? Math.random
            : seededRandom(seededHash('wp|' + seedSalt));
        var wpBbRandom = seedSalt === undefined || seedSalt === null || seedSalt === ''
            ? Math.random
            : seededRandom(seededHash('bbwp|' + seedSalt));
        var simHomeWin = eventWinProbability(eventInputs, wpSamples, simStats, wpRandom, wpBbRandom, simOpts.labTap || null);
        homeWin = clamp(Number.isFinite(simHomeWin) ? simHomeWin : homeWin, 0.05, 0.95);
        // TEAM_TRUE_TALENT_20260629: regularize the simulated win % toward a real
        // season run-differential prior (log5 of the two clubs' Pythagorean win
        // expectations + home edge). The PA-engine frequency stays dominant (75/25); the
        // prior pulls in true talent the single-game starter matchup can miss. Synthetic
        // teams (offline gate) have no season data, so this is calibration-neutral.
        if (seasonPrior != null) {
            if (!priorInRuns) homeWin = clamp(homeWin * 0.70 + seasonPrior * 0.30, 0.05, 0.95);
            liveFactors.push('Season run-differential prior: ' + home.abbreviation + ' Pyth ' + Math.round(teamSeasonPythag(home) * 100) + '% vs ' + away.abbreviation + ' ' + Math.round(teamSeasonPythag(away) * 100) + '% regularizes the projection toward true talent.');
        }
        // EXPECTED_RUNS_CONSISTENCY_20260623: align the DISPLAYED expected runs (and the
        // score range, total, and run environment that derive from them) with the actual
        // mean of the simulated box scores from the same plate-appearance engine. The
        // separate run-projection model that seeds the anchor runs ~0.3/team above the
        // realized sim mean on real rosters, so the headline number used to disagree with
        // the box score below it. The box score itself is unchanged (it is anchored to
        // eventInputs); only the reported summary is reconciled to what was simulated.
        if (Number.isFinite(simStats.awayMean) && Number.isFinite(simStats.homeMean)) {
            awayRuns = clamp(simStats.awayMean, 1.6, 9.4);
            homeRuns = clamp(simStats.homeMean, 1.6, 9.4);
            totalRuns = awayRuns + homeRuns;
        }
        var awayWin = 1 - homeWin;
        var winner = homeWin >= awayWin ? home : away;
        var winnerPct = Math.max(homeWin, awayWin);
        var boxScore = buildBoxScore(away, home, awayPitcher, homePitcher, awayRuns, homeRuns, awayWin, homeWin, seedSalt, allowUpset, rosterContext, eventInputs, simWeather);
        var projectedAwayScore = boxScore.away.runs;
        var projectedHomeScore = boxScore.home.runs;
        var finalWinner = boxScore.winner;
        var reasonParts = [];
        reasonParts.push(winner.name + (Math.abs(homeWin - awayWin) > 0 ? ' is the model favorite, with the higher win probability.' : ' is even with the other side.'));
        if (Math.abs(away.offense - home.offense) >= 4) reasonParts.push(edgeLabel('offense', away, home) + ' on offense.');
        if (Math.abs(away.startingPitching - home.startingPitching) >= 4) reasonParts.push(edgeLabel('startingPitching', away, home) + ' in starting pitching.');
        if (Math.abs(away.bullpen - home.bullpen) >= 4) reasonParts.push(edgeLabel('bullpen', away, home) + ' in bullpen baseline.');
        if (awayPitcher && homePitcher) reasonParts.push('Selected starters: ' + awayPitcher.name + ' vs ' + homePitcher.name + '.');
        var out = {
            status: 'estimated',
            away: away,
            home: home,
            winner: winner,
            winnerPct: winnerPct,
            awayWin: awayWin,
            homeWin: homeWin,
            marketWin: marketWin,
            awayRuns: round1(awayRuns),
            homeRuns: round1(homeRuns),
            projectedAwayScore: projectedAwayScore,
            projectedHomeScore: projectedHomeScore,
            finalWinner: finalWinner,
            boxScore: boxScore,
            awayRange: [round1(Math.max(0.5, awayRuns - spread)), round1(awayRuns + spread)],
            homeRange: [round1(Math.max(0.5, homeRuns - spread)), round1(homeRuns + spread)],
            totalRange: [round1(Math.max(2, totalRuns - spread * 1.35)), round1(totalRuns + spread * 1.35)],
            runEnvironment: totalRuns >= 9.8 ? 'Elevated' : (totalRuns <= 7.4 ? 'Suppressed' : 'Balanced'),
            volatility: volatilityLabel(volatility),
            strengthGap: round1(Math.abs(homeStrength - awayStrength)),
            confidence: confidenceLabel(winnerPct),
            confidenceBand: confidenceLabel(winnerPct),
            eraAdjustment: eraAdjustmentNote(away, home),
            simulationMode: simulationModeLabel(),
            // Everything the page needs to say honestly where this number came from.
            marketInfluence: marketInfluence,
            modelInputMode: state.marketMode === 'market' ? 'Market-informed' : 'Pure TMR simulation',
            dataMode: dataModeLabel(),
            dataLimitations: dataModeDetail(),
            dataSourcesUsed: verifiedLiveInputs().map(function (source) { return source.label; }),
            missingDataSources: state.liveInputs.filter(function (source) { return !source.verified; }).map(function (source) { return source.label; }),
            liveFactors: liveFactors,
            offensiveEdge: edgeLabel('offense', away, home),
            pitchingEdge: edgeLabel('startingPitching', away, home),
            runPreventionEdge: edgeLabel('runPrevention', away, home),
            bullpenEdge: edgeLabel('bullpen', away, home),
            keyExplanation: reasonParts.join(' '),
            starterRunStep: starterRunStep,
            awayPitcher: awayPitcher,
            homePitcher: homePitcher,
            // POSTSEASON_MODE_20261001 (additive): the series simulator replays
            // these exact sides; postseason is null for regular season games.
            eventInputs: eventInputs,
            averages: simStats.averages || null,
            gamesRun: wpSamples,
            postseason: simOpts.postseason || null
        };
        if (simOpts.playOne) playOneGame(out, function (salt) {
            return buildBoxScore(away, home, awayPitcher, homePitcher, awayRuns, homeRuns, awayWin, homeWin, salt, allowUpset, rosterContext, eventInputs, simWeather);
        }, seedSalt);
        return out;
    }
    // SIM_LIVE_GAME_20261227: the box score is one simulated game, played pitch by pitch and
    // shown as it finished. It is never picked for its score: the first finished game drawn
    // from the seed is the one shown, so the same seed always replays the same game.
    function playOneGame(out, build, seedSalt) {
        function finished(b) { return !!(b && b.players && b.eventLog && b.away && b.home && b.away.runs !== b.home.runs && (b.gameStatus || 'final') === 'final'); }
        if (!out.boxScore || finished(out.boxScore)) return;
        var base = seedSalt === undefined || seedSalt === null || seedSalt === '' ? null : String(seedSalt);
        for (var k = 1; k <= 20; k++) {
            var b = build(base === null ? null : base + '|play' + k);
            if (finished(b)) { out.boxScore = b; out.projectedAwayScore = b.away.runs; out.projectedHomeScore = b.home.runs; out.finalWinner = b.winner; return; }
        }
    }
    // The simulated final of that game. null when a result carries no finished game.
    function playedGame(result) {
        var bs = result && result.boxScore;
        if (!bs || !bs.players || !bs.eventLog || !bs.away || !bs.home || bs.away.runs === bs.home.runs || (bs.gameStatus || 'final') !== 'final') return null;
        return { away: bs.away.runs, home: bs.home.runs, winner: bs.away.runs > bs.home.runs ? 'away' : 'home', innings: bs.totalInnings, played: true };
    }
    // How many games the averages and the win probability were counted from.
    function gamesRun(result) {
        var n = Number(result && result.gamesRun);
        return n > 0 ? n : null;
    }
    function averageLabel(result) {
        var n = gamesRun(result);
        return n ? n.toLocaleString('en-US') + '-Game Average' : 'Model Average';
    }

    // =====================================================================
    // POSTSEASON_MODE_20261001: playoff game mode and series simulator.
    //
    // What this adds, and what it does not:
    //   * A postseason game is detected from the official MLB postseason series
    //     feed (statsapi /schedule/postseason/series). statsapi gameType codes:
    //     F = Wild Card Series, D = Division Series, L = League Championship
    //     Series, W = World Series.
    //   * The roster is the same /teams/{id}/roster?rosterType=active call the
    //     regular season uses. Verified 2026-10-01: during the postseason that
    //     endpoint returns the 26 man playoff roster (NYY 26, ATL 26), where the
    //     same call dated 2026-09-27 returned the 28 man September roster.
    //   * Engine changes in a postseason game (each gated on side.postseason,
    //     so a regular season game never reaches them): shorter starter leash,
    //     lower pitch limit, quicker hook, a three arm top heavy middle relief
    //     group, the best non closer arm in close late innings, and a closer who
    //     may enter in the 8th of an elimination game. All of these are modeling
    //     ASSUMPTIONS stated in comments at their use sites; none is presented to
    //     the visitor as a measured playoff statistic.
    //   * The series simulator replays the same plate appearance engine game by
    //     game, with each club's top three (Wild Card) or top four starters on
    //     their real rest days, home field by round, and bullpen workload carried
    //     from game to game (off days restore it).
    // =====================================================================
    // Home field: H = higher seed hosts, L = lower seed hosts.
    // days: typical day offsets from Game 1, used only when the official feed
    // has no dates for a game (the feed's own dates always win).
    var POSTSEASON_ROUNDS = {
        F: { type: 'F', key: 'WC', label: 'Wild Card Series', bestOf: 3, rotation: 3, pattern: ['H', 'H', 'H'], days: [0, 1, 2] },
        D: { type: 'D', key: 'DS', label: 'Division Series', bestOf: 5, rotation: 4, pattern: ['H', 'H', 'L', 'L', 'H'], days: [0, 1, 3, 4, 6] },
        L: { type: 'L', key: 'LCS', label: 'League Championship Series', bestOf: 7, rotation: 4, pattern: ['H', 'H', 'L', 'L', 'L', 'H', 'H'], days: [0, 1, 3, 4, 5, 7, 8] },
        W: { type: 'W', key: 'WS', label: 'World Series', bestOf: 7, rotation: 4, pattern: ['H', 'H', 'L', 'L', 'L', 'H', 'H'], days: [0, 1, 3, 4, 5, 7, 8] }
    };
    // Starters need four days of rest (pitching every fifth day) to count as
    // fully rested. Fewer is "short rest" and shortens his leash further.
    var POSTSEASON_FULL_REST_DAYS = 4;
    function isPostseasonGameType(gameType) {
        return Object.prototype.hasOwnProperty.call(POSTSEASON_ROUNDS, String(gameType || ''));
    }
    function postseasonRound(gameType) { return isPostseasonGameType(gameType) ? POSTSEASON_ROUNDS[gameType] : null; }
    function seriesWinsNeeded(bestOf) { return Math.floor(Number(bestOf) / 2) + 1; }
    // gameNumber is 1 based. Returns 'H' (higher seed at home) or 'L'.
    function seriesHomeSeed(round, gameNumber) {
        var r = typeof round === 'string' ? postseasonRound(round) : round;
        if (!r || gameNumber < 1 || gameNumber > r.bestOf) return null;
        return r.pattern[gameNumber - 1];
    }
    // "PHI leads 1 to 0", "Series tied 1 to 1", "PHI wins 2 to 0". Words, not a
    // dash, because the page copy rule forbids dashes.
    function seriesStateText(winsA, winsB, abbrA, abbrB, bestOf) {
        var need = seriesWinsNeeded(bestOf);
        if (winsA === winsB) return 'Series tied ' + winsA + ' to ' + winsB;
        var leader = winsA > winsB ? abbrA : abbrB;
        var hi = Math.max(winsA, winsB), lo = Math.min(winsA, winsB);
        return leader + (hi >= need ? ' wins ' : ' leads ') + hi + ' to ' + lo;
    }
    function abbrForMlbTeamId(id) {
        var key = String(id || '');
        var abbrs = Object.keys(MLB_TEAM_IDS);
        for (var i = 0; i < abbrs.length; i += 1) if (String(MLB_TEAM_IDS[abbrs[i]]) === key) return abbrs[i];
        return null;
    }
    // Pure: the official series feed (one series object) to a compact context.
    function seriesContextFromFeed(series, todayIso) {
        if (!series || !Array.isArray(series.games) || !series.games.length) return null;
        var games = series.games.slice().sort(function (a, b) { return Number(a.seriesGameNumber || 0) - Number(b.seriesGameNumber || 0); });
        var gameType = (series.series && series.series.gameType) || games[0].gameType;
        var round = postseasonRound(gameType);
        if (!round) return null;
        var g1 = games[0];
        var higher = abbrForMlbTeamId(g1.teams && g1.teams.home && g1.teams.home.team && g1.teams.home.team.id);
        var lower = abbrForMlbTeamId(g1.teams && g1.teams.away && g1.teams.away.team && g1.teams.away.team.id);
        if (!higher || !lower) return null;
        var wins = {}; wins[higher] = 0; wins[lower] = 0;
        var day0 = g1.officialDate ? Date.parse(g1.officialDate + 'T12:00:00Z') : NaN;
        var list = games.map(function (g) {
            var homeAbbr = abbrForMlbTeamId(g.teams && g.teams.home && g.teams.home.team && g.teams.home.team.id);
            var awayAbbr = abbrForMlbTeamId(g.teams && g.teams.away && g.teams.away.team && g.teams.away.team.id);
            var final = !!(g.status && g.status.abstractGameState === 'Final' && !/postponed|suspended|cancel/i.test(String(g.status.detailedState || '')));
            var winner = null;
            if (final) {
                if (g.teams.home.isWinner) winner = homeAbbr;
                else if (g.teams.away.isWinner) winner = awayAbbr;
            }
            if (winner && Object.prototype.hasOwnProperty.call(wins, winner)) wins[winner] += 1;
            var t = g.officialDate ? Date.parse(g.officialDate + 'T12:00:00Z') : NaN;
            return {
                number: Number(g.seriesGameNumber || 0),
                gamePk: g.gamePk || null,
                date: g.officialDate || null,
                day: Number.isFinite(t) && Number.isFinite(day0) ? Math.round((t - day0) / 86400000) : null,
                homeAbbr: homeAbbr, awayAbbr: awayAbbr,
                final: final, winner: winner,
                inProgress: !!(g.status && g.status.abstractGameState === 'Live'),
                ifNecessary: g.ifNecessary === 'Y'
            };
        });
        var need = seriesWinsNeeded(round.bestOf);
        var played = wins[higher] + wins[lower];
        var isOver = wins[higher] >= need || wins[lower] >= need;
        return {
            source: 'MLB Stats API postseason series',
            seriesId: (series.series && series.series.id) || null,
            gameType: gameType, round: round, label: games[0].seriesDescription || round.label,
            higher: higher, lower: lower, wins: wins, played: played, isOver: isOver,
            nextGameNumber: isOver ? null : played + 1,
            games: list,
            stateText: seriesStateText(wins[higher], wins[lower], higher, lower, round.bestOf),
            today: todayIso || null
        };
    }
    function findSeriesForTeams(seriesList, abbrA, abbrB) {
        var idA = String(MLB_TEAM_IDS[abbrA] || ''), idB = String(MLB_TEAM_IDS[abbrB] || '');
        if (!idA || !idB || !Array.isArray(seriesList)) return null;
        var found = null;
        seriesList.forEach(function (s) {
            var g = s && Array.isArray(s.games) ? s.games[0] : null;
            if (!g || !g.teams) return;
            var ids = [String(g.teams.home && g.teams.home.team && g.teams.home.team.id), String(g.teams.away && g.teams.away.team && g.teams.away.team.id)];
            if (ids.indexOf(idA) !== -1 && ids.indexOf(idB) !== -1) found = s; // later rounds come later in the feed
        });
        return found;
    }
    function postseasonFeedWindowOpen() {
        // The feed is only consulted from late September to mid November, so a
        // regular season run never makes this request at all.
        var d = new Date();
        var m = d.getMonth() + 1, day = d.getDate();
        return (m === 9 && day >= 20) || m === 10 || m === 11;
    }
    var POSTSEASON_FEED_TTL_MS = 300000;
    function fetchPostseasonSeries() {
        if (!postseasonFeedWindowOpen()) return Promise.resolve(null);
        var cached = state.liveContext.postseasonSeries;
        if (cached && (Date.now() - (cached.fetchedAt || 0)) < POSTSEASON_FEED_TTL_MS) return Promise.resolve(cached);
        var url = 'https://statsapi.mlb.com/api/v1/schedule/postseason/series?sportId=1&season=' + encodeURIComponent(seasonYear()) + '&_=' + encodeURIComponent(UI_BUILD);
        return fetchJson(url, { cache: 'no-store', timeoutMs: 8000 }).then(function (data) {
            state.liveContext.postseasonSeries = { fetchedAt: Date.now(), series: Array.isArray(data && data.series) ? data.series : [] };
            return state.liveContext.postseasonSeries;
        }).catch(function () {
            state.liveContext.postseasonSeries = { fetchedAt: Date.now(), series: (cached && cached.series) || [], error: true };
            return state.liveContext.postseasonSeries;
        });
    }
    function postseasonContextFor(away, home) {
        if (!away || !home || away.era !== 'current' || home.era !== 'current') return null;
        var feed = state.liveContext.postseasonSeries;
        if (!feed || !Array.isArray(feed.series)) return null;
        var s = findSeriesForTeams(feed.series, away.abbreviation, home.abbreviation);
        return s ? seriesContextFromFeed(s, todayIsoLocal()) : null;
    }
    // The single game options for a live postseason game (or null).
    function postseasonGameOpts(series, gameNumber) {
        if (!series || series.isOver) return null;
        var n = gameNumber || series.nextGameNumber;
        var need = seriesWinsNeeded(series.round.bestOf);
        var elimination = series.wins[series.higher] === need - 1 || series.wins[series.lower] === need - 1;
        return {
            round: series.round.key, gameType: series.gameType,
            label: series.label + ', Game ' + n + ', ' + series.stateText,
            shortLabel: series.round.key + ' Game ' + n,
            gameNumber: n, elimination: elimination
        };
    }

    // ---- Series math (pure, unit tested) ----------------------------------
    // Pick starters for each game. candidates: best first. days: day offset of
    // each game from Game 1. fixed: { gameNumber: pitcher } overrides (today's
    // confirmed starter). Rule: the best of the top `rotation` arms who has had
    // at least four days of rest; if nobody has, the most rested (short rest).
    function planSeriesRotation(candidates, days, rotation, fixed) {
        var pool = (candidates || []).slice(0, Math.max(1, rotation || 4));
        var last = {};
        function key(p) { return p ? (normalizeName(p.name) || String(p.mlbId || p.id)) : ''; }
        function restOf(p, day) { var k = key(p); return Object.prototype.hasOwnProperty.call(last, k) ? day - last[k] - 1 : null; }
        var plan = [];
        for (var i = 0; i < days.length; i += 1) {
            var day = days[i];
            var pick = fixed && fixed[i + 1] ? fixed[i + 1] : null;
            if (!pick) {
                for (var j = 0; j < pool.length && !pick; j += 1) {
                    var r = restOf(pool[j], day);
                    // never started this series, or fully rested, and not fixed to start a later game
                    if (r === null || r >= POSTSEASON_FULL_REST_DAYS) pick = pool[j];
                }
                if (!pick && pool.length) {
                    pick = pool.slice().sort(function (a, b) { return (restOf(b, day) || 0) - (restOf(a, day) || 0); })[0];
                }
            }
            var rest = pick ? restOf(pick, day) : null;
            if (pick) last[key(pick)] = day;
            plan.push({ game: i + 1, day: day, pitcher: pick || null, restDays: rest, shortRest: rest !== null && rest < POSTSEASON_FULL_REST_DAYS });
        }
        return plan;
    }
    // Generic best of N Monte Carlo. playGame(gameNumber, seriesIndex) returns
    // 'A' or 'B'. Every series ends exactly when one side reaches the win
    // target; nothing else can end it.
    function runSeriesMonteCarlo(cfg) {
        var bestOf = Number(cfg.bestOf);
        var need = seriesWinsNeeded(bestOf);
        var a0 = Number(cfg.winsA || 0), b0 = Number(cfg.winsB || 0);
        var n = Math.max(1, Math.floor(Number(cfg.nSeries) || 1));
        var out = { nSeries: n, bestOf: bestOf, winsNeeded: need, startWinsA: a0, startWinsB: b0, seriesWinsA: 0, seriesWinsB: 0, lengthCounts: {}, outcomeCounts: { A: {}, B: {} }, gameReached: {}, gameWinsA: {} };
        if (a0 >= need || b0 >= need || a0 + b0 >= bestOf) {
            out.decided = a0 >= need ? 'A' : 'B';
        } else {
            for (var s = 0; s < n; s += 1) {
                if (typeof cfg.onSeriesStart === 'function') cfg.onSeriesStart(s);
                var a = a0, b = b0, g = a0 + b0 + 1;
                while (a < need && b < need) {
                    var w = cfg.playGame(g, s, a, b);
                    out.gameReached[g] = (out.gameReached[g] || 0) + 1;
                    if (w === 'A') { a += 1; out.gameWinsA[g] = (out.gameWinsA[g] || 0) + 1; } else b += 1;
                    g += 1;
                }
                var len = a + b, winner = a >= need ? 'A' : 'B';
                out.lengthCounts[len] = (out.lengthCounts[len] || 0) + 1;
                out.outcomeCounts[winner][len] = (out.outcomeCounts[winner][len] || 0) + 1;
                if (winner === 'A') out.seriesWinsA += 1; else out.seriesWinsB += 1;
            }
        }
        var total = out.decided ? 1 : n;
        out.pA = out.decided ? (out.decided === 'A' ? 1 : 0) : out.seriesWinsA / n;
        out.pB = 1 - out.pA;
        out.lengthDist = {};
        Object.keys(out.lengthCounts).forEach(function (k) { out.lengthDist[k] = out.lengthCounts[k] / total; });
        out.outcomeDist = { A: {}, B: {} };
        ['A', 'B'].forEach(function (side) {
            Object.keys(out.outcomeCounts[side]).forEach(function (k) { out.outcomeDist[side][k] = out.outcomeCounts[side][k] / total; });
        });
        return out;
    }
    // Reliever workload carried between series games (assumption, documented):
    // an arm is unavailable the day after he records five or more outs, and the
    // day after pitching on two consecutive days. Any off day clears both, which
    // is how an off day restores the pen.
    function relieverUnavailable(history, day) {
        if (!Array.isArray(history) || !history.length) return false;
        var prev = history.filter(function (h) { return h.day === day - 1; })[0];
        if (!prev) return false;
        if (prev.outs >= 5) return true;
        return history.some(function (h) { return h.day === day - 2; });
    }

    // ---- Engine backed series simulation ---------------------------------
    function starterCandidatesFor(team, side, context) {
        var opts = pitcherOptionsFor(team, side, context) || [];
        var starters = opts.filter(function (p) {
            if (!p || p.emergencyFallback) return false;
            var st = p.mlbId ? cachedPlayerStat(p.mlbId, 'pitching') : null;
            return !st || Number(st.gamesStarted || 0) >= 5 || p.confirmed;
        });
        if (!starters.length) starters = opts.slice();
        return starters.slice().sort(function (a, b) { return (Number(b.quality) || 100) - (Number(a.quality) || 100); });
    }
    function simulatePostseasonSeries(away, home, series, settings) {
        // settings: { higher, lower (team objects), round, winsHigher, winsLower,
        //   nSeries, seed, currentGameNumber }
        var round = settings.round;
        var higher = settings.higher, lower = settings.lower;
        var need = seriesWinsNeeded(round.bestOf);
        var played = settings.winsHigher + settings.winsLower;
        var firstGame = played + 1;
        var feedGames = series && series.round && series.round.type === round.type ? series.games : [];
        function feedGame(n) { return (feedGames || []).filter(function (g) { return g.number === n; })[0] || null; }
        var days = [];
        for (var gi = 1; gi <= round.bestOf; gi += 1) {
            var fg = feedGame(gi);
            days.push(fg && Number.isFinite(fg.day) ? fg.day : round.days[gi - 1]);
        }
        var ctx = state.activeLiveContext;
        var sideOf = function (team) { return team.id === away.id ? 'away' : 'home'; };
        var selectedFor = function (team) { return selectedPitcher(sideOf(team), team, ctx); };
        // Today's selected starters pitch the next game; everyone else follows
        // the rest rule. Games already played are planned by the same rule so
        // rest days carry forward (an approximation: the feed does not name the
        // starters of finished games).
        // The feed does not name the starters of finished games, so the plan
        // starts at the next game: today's selected starter is fixed for it and
        // everyone after follows the rest rule from there.
        var remainingDays = days.slice(firstGame - 1);
        var planH = [].concat(new Array(firstGame - 1), planSeriesRotation(starterCandidatesFor(higher, sideOf(higher), ctx), remainingDays, round.rotation, { 1: selectedFor(higher) }));
        var planL = [].concat(new Array(firstGame - 1), planSeriesRotation(starterCandidatesFor(lower, sideOf(lower), ctx), remainingDays, round.rotation, { 1: selectedFor(lower) }));
        var seed = String(settings.seed || 'series');
        var configs = {};
        var g;
        for (g = firstGame; g <= round.bestOf; g += 1) {
            var fg2 = feedGame(g);
            var homeIsHigher = fg2 && fg2.homeAbbr ? fg2.homeAbbr === higher.abbreviation : seriesHomeSeed(round, g) === 'H';
            var homeTeam = homeIsHigher ? higher : lower;
            var awayTeam = homeIsHigher ? lower : higher;
            var hp = homeIsHigher ? planH[g - 1] : planL[g - 1];
            var ap = homeIsHigher ? planL[g - 1] : planH[g - 1];
            var shortRest = {};
            if (hp && hp.shortRest) shortRest[homeTeam.abbreviation] = true;
            if (ap && ap.shortRest) shortRest[awayTeam.abbreviation] = true;
            var isToday = g === firstGame && awayTeam.id === away.id;
            var gameCtx = isToday ? ctx : { recentForm: buildRecentForm(awayTeam, homeTeam) };
            var built = simulate(awayTeam, homeTeam, gameCtx, seed + '|cfg|' + g, false, isToday ? state.simWeatherCondition : 'clear', {
                postseason: { round: round.key, gameType: round.type, label: round.label + ', Game ' + g, shortRest: shortRest },
                awayPitcher: ap && ap.pitcher, homePitcher: hp && hp.pitcher,
                wpSamples: 1, skipTodayWeather: !isToday
            });
            configs[g] = {
                game: g, day: days[g - 1], home: homeTeam, away: awayTeam,
                homePitcher: hp && hp.pitcher, awayPitcher: ap && ap.pitcher,
                homeRest: hp ? hp.restDays : null, awayRest: ap ? ap.restDays : null,
                homeShortRest: !!(hp && hp.shortRest), awayShortRest: !!(ap && ap.shortRest),
                inputs: built.eventInputs, eliminationCount: 0
            };
        }
        var rnd = seededRandom(seededHash('series|' + seed));
        var bbRnd = seededRandom(seededHash('seriesbb|' + seed));
        var usage = {}; // per series: abbr -> name -> [{day, outs}]
        function gameSideFor(base, abbr, day, elimination) {
            var hist = usage[abbr] || {};
            var arms = base.pitchers.slice(0, base._baseArms || base.pitchers.length);
            // BULLPEN_WORKLOAD_LEDGER_20261023: the real pre-series workload
            // applies to the first game simulated; from then on the series'
            // own usage record (relieverUnavailable) is the authority, and an
            // off day or two clears last week's work the same way it does for
            // arms used inside the series.
            var firstDay = days[firstGame - 1];
            arms.forEach(function (p, idx) {
                if (idx === 0) return;
                p.unavailable = !!(p._ledgerUnavailable && day === firstDay);
                p.limited = !!(p._ledger && p._ledger.availability === 'limited' && day === firstDay);
            });
            var keep = arms.filter(function (p, idx) { return idx === 0 || (!relieverUnavailable(hist[p.name], day) && !p.unavailable); });
            var forced = [];
            if (workloadV2()) {
                // SERIES_FATIGUE_FALLBACK_20261023: with fewer than two rested
                // relievers the old rule reinstated the ENTIRE pen, so an arm who
                // threw two innings yesterday was scheduled as if fresh. Bring
                // back only the least-worked arms needed to reach two, record who,
                // and let the roster depth arms cover the rest.
                if (keep.length < 3) {
                    var tired = arms.filter(function (p, idx) { return idx > 0 && keep.indexOf(p) === -1; }).sort(function (a, b) {
                        var wa = (hist[a.name] || []).filter(function (h) { return h.day >= day - 2; }).reduce(function (t, h) { return t + h.outs; }, 0);
                        var wb = (hist[b.name] || []).filter(function (h) { return h.day >= day - 2; }).reduce(function (t, h) { return t + h.outs; }, 0);
                        return wa - wb;
                    });
                    while (keep.length < 3 && tired.length) { var back = tired.shift(); keep.push(back); forced.push(back.name); }
                    keep.sort(function (a, b) { return arms.indexOf(a) - arms.indexOf(b); });
                }
            } else if (keep.length < 2) keep = arms; // never leave a club with no pen at all
            arms.forEach(function (p) { p.capOverride = (elimination && p.role === 'CL') ? 7 : undefined; });
            var s = Object.create(base);
            s.pitchers = keep;
            s._baseArms = keep.length;
            s.elimination = !!elimination;
            s.restedOut = arms.length - keep.length;
            s.forcedFatigued = forced;
            // Depth arms come from the roster at game time; they obey the same rule.
            s._seriesUnavailable = {};
            (base.reservePen || []).forEach(function (r) { if (relieverUnavailable(hist[r.name], day)) s._seriesUnavailable[r.name] = true; });
            return s;
        }
        function record(side, abbr, day) {
            usage[abbr] = usage[abbr] || {};
            side.pitchers.forEach(function (p, idx) {
                if (idx === 0 || !p.acc || !(p.acc.bf > 0)) return;
                (usage[abbr][p.name] = usage[abbr][p.name] || []).push({ day: day, outs: p.acc.outs || 0 });
            });
        }
        var t0 = Date.now();
        var mc = runSeriesMonteCarlo({
            bestOf: round.bestOf, winsA: settings.winsHigher, winsB: settings.winsLower, nSeries: settings.nSeries,
            onSeriesStart: function () { usage = {}; },
            playGame: function (gameNumber, s, a, b) {
                var c = configs[gameNumber];
                var elim = a === need - 1 || b === need - 1;
                if (elim) c.eliminationCount += 1;
                var awaySide = gameSideFor(c.inputs.awaySide, c.away.abbreviation, c.day, elim);
                var homeSide = gameSideFor(c.inputs.homeSide, c.home.abbreviation, c.day, elim);
                var res = evSimGame(awaySide, homeSide, rnd, null, null, bbRnd);
                record(awaySide, c.away.abbreviation, c.day);
                record(homeSide, c.home.abbreviation, c.day);
                // Optional observer (tests): every simulated series game, its day
                // and both staffs as they finished it. Never set by the page.
                if (typeof settings.onGame === 'function') settings.onGame({ series: s, game: gameNumber, day: c.day, away: awaySide, home: homeSide, awayAbbr: c.away.abbreviation, homeAbbr: c.home.abbreviation });
                // A tie cannot come out of a played game without weather; if one
                // ever did, the home club is credited (documented, vanishingly rare).
                var homeWon = res.hRuns >= res.aRuns;
                var winnerTeam = homeWon ? c.home : c.away;
                return winnerTeam.id === higher.id ? 'A' : 'B';
            }
        });
        // Clean up the per game flags so nothing leaks into a later run.
        Object.keys(configs).forEach(function (k) {
            [configs[k].inputs.awaySide, configs[k].inputs.homeSide].forEach(function (side) {
                side.pitchers.forEach(function (p) { p.capOverride = undefined; p.unavailable = !!p._ledgerUnavailable; p.limited = !!(p._ledger && p._ledger.availability === 'limited'); });
            });
        });
        return {
            round: round, higher: higher, lower: lower, mc: mc, configs: configs, firstGame: firstGame,
            winsHigher: settings.winsHigher, winsLower: settings.winsLower, nSeries: settings.nSeries,
            seed: seed, elapsedMs: Date.now() - t0, fromFeed: !!(series && series.round && series.round.type === round.type)
        };
    }

    // ---- Presentation helpers ---------------------------------------------
    // HEADSHOTS_20261001: official MLB headshot CDN. The d_people:generic part
    // makes the CDN itself answer with a generic silhouette for an unknown id;
    // the initials underneath cover a network failure (the img is hidden by the
    // delegated error listener in wireEvents). Lazy, async, fixed size.
    function mlbHeadshotUrl(mlbId) {
        return 'https://img.mlbstatic.com/mlb-photos/image/upload/d_people:generic:headshot:67:current.png/w_120,q_auto:best/v1/people/' + encodeURIComponent(String(mlbId)) + '/headshot/67/current';
    }
    function initialsOf(name) {
        var parts = String(name || '').replace(/\s*\([^)]*\)\s*$/, '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return '?';
        var first = parts[0].charAt(0), last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
        return (first + last).toUpperCase();
    }
    function headshotHtml(mlbId, name, size, extraClass) {
        var px = Number(size) || 32;
        var cls = 'tmr-hs' + (extraClass ? ' ' + extraClass : '');
        var fallback = '<span class="tmr-hs-initials" aria-hidden="true">' + escapeHtml(initialsOf(name)) + '</span>';
        var idOk = /^\d{3,8}$/.test(String(mlbId || ''));
        if (!idOk) return '<span class="' + cls + ' tmr-hs-noimg" style="width:' + px + 'px;height:' + px + 'px">' + fallback + '</span>';
        return '<span class="' + cls + '" style="width:' + px + 'px;height:' + px + 'px">' + fallback +
            '<img src="' + escapeAttr(mlbHeadshotUrl(mlbId)) + '" alt="" width="' + px + '" height="' + px + '" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-tmr-hs="1"></span>';
    }
    function pct1(v) { return Number.isFinite(v) ? (v * 100).toFixed(1).replace(/\.0$/, '') + '%' : '--'; }
    function restLabel(days, isShort) {
        if (days === null || days === undefined) return 'Rested';
        return days + ' days rest' + (isShort ? ' (short rest)' : '');
    }
    function ensurePostseasonPanel() {
        var existing = byId('postseasonPanel');
        if (existing && existing.getAttribute && existing.getAttribute('data-ps-mounted') === '1') return existing;
        var anchor = byId('resultCard');
        if (!anchor || !anchor.parentNode || typeof document.createElement !== 'function') return null;
        var el = document.createElement('section');
        if (!el || typeof el.setAttribute !== 'function') return null;
        el.id = 'postseasonPanel';
        el.className = 'ps-panel';
        el.setAttribute('data-ps-mounted', '1');
        el.setAttribute('data-ps-state', 'hidden');
        el.setAttribute('aria-label', 'Postseason series simulator');
        el.hidden = true;
        anchor.parentNode.insertBefore(el, anchor.nextSibling);
        el.addEventListener('click', function (e) {
            var btn = e.target && e.target.closest && e.target.closest('[data-ps-action]');
            if (!btn) return;
            e.preventDefault();
            if (btn.getAttribute('data-ps-action') === 'run') runPostseasonSeriesFromPanel();
        });
        el.addEventListener('change', function (e) {
            if (e.target && e.target.getAttribute && e.target.getAttribute('data-ps-field') === 'round') renderPostseasonPanel(state.simulation, { keepResult: false });
        });
        return el;
    }
    function psSelect(field, options, value, label) {
        return '<label class="ps-field"><span>' + escapeHtml(label) + '</span><select class="sim-select" data-ps-field="' + escapeAttr(field) + '">' +
            options.map(function (o) { return '<option value="' + escapeAttr(o[0]) + '"' + (String(o[0]) === String(value) ? ' selected' : '') + '>' + escapeHtml(o[1]) + '</option>'; }).join('') +
            '</select></label>';
    }
    function psFieldValue(panel, field) {
        var el = panel && panel.querySelector ? panel.querySelector('[data-ps-field="' + field + '"]') : null;
        return el ? el.value : null;
    }
    // Renders the series panel for the current result. Live series: prefilled
    // from the official feed. Otherwise a hypothetical series the visitor sets up.
    function renderPostseasonPanel(result, opts) {
        var panel = ensurePostseasonPanel();
        if (!panel) return;
        opts = opts || {};
        function pv(f) { return opts.fresh ? null : psFieldValue(panel, f); }
        if (!result || !result.away || !result.home || result.away.era !== 'current' || result.home.era !== 'current') {
            panel.hidden = true;
            panel.setAttribute('data-ps-state', 'hidden');
            panel.innerHTML = '';
            return;
        }
        var series = result.postseasonSeries || null;
        var prevRound = pv('round');
        var roundType = prevRound && postseasonRound(prevRound) ? prevRound : (series ? series.gameType : 'D');
        var round = postseasonRound(roundType);
        var useFeed = !!(series && !series.isOver && series.gameType === roundType);
        var live = useFeed;
        var higherAbbr = useFeed ? series.higher : (pv('higher') || result.home.abbreviation);
        if (higherAbbr !== result.away.abbreviation && higherAbbr !== result.home.abbreviation) higherAbbr = result.home.abbreviation;
                var need = seriesWinsNeeded(round.bestOf);
        var wH = useFeed ? series.wins[series.higher] : Number(pv('winsHigher') || 0);
        var wL = useFeed ? series.wins[series.lower] : Number(pv('winsLower') || 0);
        if (!(wH < need && wL < need)) { wH = Math.min(wH, need - 1); wL = Math.min(wL, need - 1); }
        var nSeries = Number(pv('count') || 500);
        var headline = live
            ? escapeHtml(series.label) + ': Game ' + series.nextGameNumber + ', ' + escapeHtml(series.stateText)
            : (series && series.isOver ? escapeHtml(series.label) + ': ' + escapeHtml(series.stateText) + '. Set up a hypothetical series below.' : 'Hypothetical playoff series between these two clubs');
        var winOpts = []; for (var w = 0; w < need; w += 1) winOpts.push([w, String(w)]);
        var controls = useFeed && live
            ? '<input type="hidden" data-ps-field="higher" value="' + escapeAttr(higherAbbr) + '">'
            : psSelect('higher', [[result.home.abbreviation, result.home.name], [result.away.abbreviation, result.away.name]], higherAbbr, 'Higher seed (home field)') +
              psSelect('winsHigher', winOpts, wH, 'Higher seed wins so far') +
              psSelect('winsLower', winOpts, wL, 'Lower seed wins so far');
        panel.hidden = false;
        panel.setAttribute('data-ps-state', live ? 'live' : 'hypothetical');
        panel.innerHTML =
            '<div class="ps-head"><span class="ps-kicker">' + (live ? 'Postseason mode' : 'Playoff series') + '</span>' +
            '<h3>' + headline + '</h3>' +
            (live ? '<p class="ps-source">Series state from the official MLB postseason feed. Home field follows the official schedule.</p>' : '<p class="ps-source">Home field by round: Wild Card all games at the higher seed, Division Series 2, 2, 1, LCS and World Series 2, 3, 2.</p>') +
            '</div>' +
            '<div class="ps-controls">' +
            psSelect('round', [['F', 'Wild Card (best of 3)'], ['D', 'Division Series (best of 5)'], ['L', 'LCS (best of 7)'], ['W', 'World Series (best of 7)']], roundType, 'Round') +
            controls +
            psSelect('count', [[200, 'Quick'], [500, 'Standard'], [1000, 'Deep'], [2000, 'Maximum']], nSeries, 'Simulation depth') +
            '<button type="button" class="sim-button ps-run" data-ps-action="run">Simulate Series</button>' +
            '</div>' +
            '<div class="ps-results" data-ps-results aria-live="polite">' + (opts.keepResult && state.postseasonResult ? postseasonResultHtml(state.postseasonResult) : '<p class="ps-empty">Runs the same plate appearance engine game by game, with each club\'s top ' + round.rotation + ' starters on proper rest and bullpen workload carried between games.</p>') + '</div>' +
            '<p class="ps-notes"><strong>How playoff mode plays:</strong> starters come out one to three outs sooner than in the regular season (aces last longest) at a lower pitch count; the three best middle relievers carry the bridge innings; from the 7th on in a game within two runs, the best setup arm pitches; in an elimination game the closer can enter in the 8th. A reliever who gets five or more outs, or pitches two days in a row, sits the next day, and off days reset the pen.</p>';
    }
    function postseasonResultHtml(r) {
        var mc = r.mc, round = r.round;
        var H = r.higher, L = r.lower;
        if (mc.decided) {
            var champ = mc.decided === 'A' ? H : L;
            return '<p class="ps-empty">' + escapeHtml(champ.name) + ' already won this series.</p>';
        }
        function bar(team, p, cls) {
            return '<div class="ps-odds-row ' + cls + '">' + logoMarkup(team, 'ps-logo') + '<span class="ps-team">' + escapeHtml(team.abbreviation) + '</span>' +
                '<div class="probability-track"><span style="width:' + clamp(p * 100, 2, 98) + '%"></span></div><strong>' + pct1(p) + '</strong></div>';
        }
        var lengths = [];
        for (var len = seriesWinsNeeded(round.bestOf); len <= round.bestOf; len += 1) lengths.push(len);
        var lenRows = lengths.filter(function (len) { return len > r.winsHigher + r.winsLower; }).map(function (len) {
            var a = mc.outcomeDist.A[len] || 0, b = mc.outcomeDist.B[len] || 0;
            return '<tr><th scope="row">In ' + len + '</th><td>' + pct1(a) + '</td><td>' + pct1(b) + '</td><td>' + pct1(a + b) + '</td></tr>';
        }).join('');
        var gameRows = Object.keys(r.configs).map(Number).sort(function (a, b) { return a - b; }).map(function (g) {
            var c = r.configs[g];
            var reached = mc.gameReached[g] || 0;
            var winsA = mc.gameWinsA[g] || 0;
            var homeIsHigher = c.home.id === H.id;
            var homeWinPct = reached ? (homeIsHigher ? winsA / reached : 1 - winsA / reached) : null;
            function sp(p, rest, shortRest) {
                if (!p) return '<span class="ps-sp">TBD</span>';
                return '<span class="ps-sp">' + headshotHtml(p.mlbId, p.name, 28, 'ps-sp-hs') + '<span><strong>' + escapeHtml(p.name) + '</strong><small>' + escapeHtml(restLabel(rest, shortRest)) + '</small></span></span>';
            }
            return '<tr><th scope="row">G' + g + '<small>' + escapeHtml(c.away.abbreviation) + ' at ' + escapeHtml(c.home.abbreviation) + '</small></th>' +
                '<td>' + sp(c.awayPitcher, c.awayRest, c.awayShortRest) + '</td>' +
                '<td>' + sp(c.homePitcher, c.homeRest, c.homeShortRest) + '</td>' +
                '<td class="ps-num">' + pct1(reached / mc.nSeries) + '</td>' +
                '<td class="ps-num">' + (homeWinPct === null ? '--' : escapeHtml(c.home.abbreviation) + ' ' + pct1(homeWinPct)) + '</td></tr>';
        }).join('');
        return '<div class="ps-odds">' + bar(H, mc.pA, 'is-higher') + bar(L, mc.pB, 'is-lower') + '</div>' +
            '<p class="ps-meta">' + 'Simulated from ' + escapeHtml(seriesStateText(r.winsHigher, r.winsLower, H.abbreviation, L.abbreviation, round.bestOf)) + '.</p>' +
            '<div class="ps-grid">' +
            '<div class="ps-card"><h4>Series length</h4><div class="ps-table-wrap"><table class="ps-table"><thead><tr><th>Length</th><th>' + escapeHtml(H.abbreviation) + '</th><th>' + escapeHtml(L.abbreviation) + '</th><th>Total</th></tr></thead><tbody>' + lenRows + '</tbody></table></div></div>' +
            '<div class="ps-card ps-card-wide"><h4>Game by game plan</h4><div class="ps-table-wrap"><table class="ps-table ps-plan"><thead><tr><th>Game</th><th>Away starter</th><th>Home starter</th><th>Played</th><th>Game win</th></tr></thead><tbody>' + gameRows + '</tbody></table></div>' +
            '<p class="ps-foot">"Played" is the share of simulated series that reached that game. "Game win" comes from the series games themselves, so it already reflects bullpen workload; the single game card above also blends a season run differential prior and can differ slightly.</p></div>' +
            '</div>';
    }
    function runPostseasonSeriesFromPanel() {
        var result = state.simulation;
        var panel = byId('postseasonPanel');
        if (!result || !panel) return;
        var roundType = psFieldValue(panel, 'round') || 'D';
        var round = postseasonRound(roundType);
        if (!round) return;
        var series = result.postseasonSeries || null;
        var useFeed = !!(series && series.gameType === roundType && !series.isOver);
        var higherAbbr = useFeed ? series.higher : (psFieldValue(panel, 'higher') || result.home.abbreviation);
        var higher = higherAbbr === result.away.abbreviation ? result.away : result.home;
        var lower = higher === result.away ? result.home : result.away;
        var need = seriesWinsNeeded(round.bestOf);
        var wH = useFeed ? series.wins[series.higher] : clamp(Number(psFieldValue(panel, 'winsHigher') || 0), 0, need - 1);
        var wL = useFeed ? series.wins[series.lower] : clamp(Number(psFieldValue(panel, 'winsLower') || 0), 0, need - 1);
        var nSeries = clamp(Number(psFieldValue(panel, 'count') || 500), 50, 5000);
        var box = panel.querySelector ? panel.querySelector('[data-ps-results]') : null;
        if (box) box.innerHTML = '<p class="ps-loading" role="status">Simulating ' + nSeries.toLocaleString() + ' series game by game...</p>';
        panel.setAttribute('data-ps-state', 'running');
        var baseSeed = (result.boxScore && result.boxScore.seedSalt) || ('series-' + Date.now());
        var play = function () {
            try {
                state.postseasonResult = simulatePostseasonSeries(result.away, result.home, useFeed ? series : null, {
                    round: round, higher: higher, lower: lower, winsHigher: wH, winsLower: wL, nSeries: nSeries,
                    seed: baseSeed + '|' + round.key + '|' + higher.abbreviation + '|' + wH + '-' + wL + '|' + nSeries
                });
                if (box) box.innerHTML = postseasonResultHtml(state.postseasonResult);
                panel.setAttribute('data-ps-state', 'done');
            } catch (err) {
                if (box) box.innerHTML = '<p class="ps-empty">The series simulation could not run: ' + escapeHtml(err && err.message || 'unknown error') + '</p>';
                panel.setAttribute('data-ps-state', 'error');
            }
        };
        setTimeout(function () {
            // A result kept from before a refresh can be open before the engine file is here.
            if (window.TMR_MLB_ENGINE_LOADER) engineReady().then(play, play); else play();
        }, 30);
    }

    // ---- Share / copy result ----------------------------------------------
    // SHARE_RESULT_20261001: reuses the existing deep link the history recorder
    // already honours (?simAway=PHI&simHome=ATL, see mlb-sim-history-record.js)
    // and adds simSeed, which this file reads on load. Opening the link still
    // goes through the normal Run button, so the sign in gate is untouched, and
    // the same seed with the same live rosters reproduces the same game.
    function shareUrlFor(result) {
        if (!result || !result.away || !result.home || result.away.era !== 'current' || result.home.era !== 'current') return '';
        var base = (typeof location !== 'undefined' && location.origin ? location.origin : 'https://trustmyrecord.com') + '/mlb-simulator/';
        var seed = result.boxScore && result.boxScore.seedSalt;
        return base + '?simAway=' + encodeURIComponent(result.away.abbreviation) + '&simHome=' + encodeURIComponent(result.home.abbreviation) +
            (seed ? '&simSeed=' + encodeURIComponent(seed) : '');
    }
    // SIM_SHARE_20261114: what the share buttons hand out. The archived game has
    // its own box score page, which unfurls as this game's scoreboard; the
    // simulator URL unfurls as an advert for the simulator. The id is asked for
    // when the game is recorded (mlb-sim-history-record.js), so this stays a
    // synchronous read. No id yet: the seed link, exactly as before.
    function shareLinkFor(result) {
        // SIM_SHARE_FULLPAGE_20261206: the seeded simulator link opens the full page and shows this same prediction.
        var seeded = shareUrlFor(result);
        if (seeded && /simSeed=/.test(seeded)) return seeded;
        try {
            var A = typeof window !== 'undefined' ? window.TMRSimArchive : null;
            var uid = result && result.archive_uid;
            if (uid && A && typeof A.shareUrlFor === 'function') {
                var own = A.shareUrlFor(uid);
                if (own) return own;
                A.primeShare(uid);
            }
        } catch (e) { /* the seed link stays */ }
        return shareUrlFor(result);
    }
    // SIM_ONE_PREDICTION_20261207: the one prediction a result makes, from the same card the
    // share image and the post are built on, so no two places can differ.
    // { winner: 'away'|'home'|'', away, home, win: {away, home} in whole percents, margin, total, spread }.
    function onePrediction(result) {
        var X = typeof window !== 'undefined' ? window.TMRSimShare : null;
        var card = X && X.mlbCard && X.mlbCard(result);
        if (card) {
            var one = X.prediction(card);
            one.spread = X.spreadText(card, one);
            return one;
        }
        // The share script did not load: the same averages and the same rounding.
        var winner = result.homeWin >= result.awayWin ? 'home' : 'away';
        var aw = Math.round(result.awayWin * 100);
        var gap = (winner === 'home' ? 1 : -1) * (result.homeRuns - result.awayRuns);
        var margin = gap >= 0.1 ? gap.toFixed(1) : '';
        var away = Math.round(result.awayRuns), home = Math.round(result.homeRuns), ahead = winner === 'home' ? home > away : away > home;
        if (!ahead) {
            var low = Math.max(0, Math.round((Number(result.awayRuns) + Number(result.homeRuns) - 1) / 2 + 1e-9));
            away = winner === 'home' ? low : low + 1;
            home = winner === 'home' ? low + 1 : low;
        }
        return {
            winner: winner, win: { away: aw, home: 100 - aw },
            away: String(away), home: String(home),
            margin: margin, total: (Number(result.awayRuns) + Number(result.homeRuns)).toFixed(1),
            spread: margin ? result[winner].abbreviation + ' -' + margin : "Pick'em"
        };
    }
    function winnerText(result, one) {
        return one.winner ? result[one.winner].name + ' ' + one.win[one.winner] + '%' : 'Even';
    }
    function scoreText(result, one, between) {
        return result.away.abbreviation + ' ' + one.away + between + result.home.abbreviation + ' ' + one.home;
    }
    // Results saved before SIM_ONE_PREDICTION_20261207 open with the older first sentence.
    function explanationText(result) {
        return String(result.keyExplanation || '').replace('projects ahead because the run expectation and composite team rating lean their way.', 'is the model favorite, with the higher win probability.')
            .replace('is the predicted winner, with the higher win probability.', 'is the model favorite, with the higher win probability.');
    }
    function shareTextFor(result) {
        if (!result || !result.boxScore) return '';
        var one = onePrediction(result);
        var lines = [];
        lines.push('TrustMyRecord MLB Simulator');
        if (result.postseason && result.postseason.label) lines.push(result.postseason.label);
        var game = playedGame(result);
        if (game) lines.push('Simulated game: ' + scoreText(result, game, ', '));
        lines.push(averageLabel(result) + ': ' + scoreText(result, one, ', '));
        lines.push('Model favorite: ' + winnerText(result, one));
        lines.push('Model spread: ' + one.spread + ', projected total: ' + one.total);
        if (result.awayPitcher && result.homePitcher) lines.push('Starters: ' + result.awayPitcher.name + ' vs ' + result.homePitcher.name);
        var url = shareLinkFor(result);
        if (url) lines.push(url);
        return lines.join('\n');
    }
    function copyText(text, okMsg) {
        if (!text) return;
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { setText('projectionNotice', okMsg); })
                .catch(function () { setText('projectionNotice', 'Copy failed in this browser. ' + text); });
        } else {
            setText('projectionNotice', text);
        }
    }
    function shareCard() {
        if (!window.TMRSimShare || !state.simulation) return null;
        var keep = keepResult();
        delete keep.at; // the same result keeps the same link
        return window.TMRSimShare.fromMlb(state.simulation, keep);
    }
    function copyShareLink() {
        var card = shareCard();
        if (!card) { copyText(shareLinkFor(state.simulation), 'Share link copied.'); return; }
        window.TMRSimShare.copyLink(card).then(function () { setText('projectionNotice', 'Share link copied.'); }, function () { setText('projectionNotice', 'Copy failed in this browser.'); });
    }
    function copyResult() {
        var card = shareCard();
        if (!card) { copyText(shareTextFor(state.simulation), 'Result copied. Paste it anywhere; the link opens this result.'); return; }
        window.TMRSimShare.copyResult(card).then(function () { setText('projectionNotice', 'Result copied. Paste it anywhere; the link opens this result.'); }, function () { setText('projectionNotice', 'Copy failed in this browser.'); });
    }
    function ensureShareActions() {
        var row = document.querySelector ? document.querySelector('#resultCard .result-jump-actions') : null;
        if (!row || typeof row.appendChild !== 'function' || byId('copyResultButton') && byId('copyResultButton').getAttribute && byId('copyResultButton').getAttribute('data-share') === '1') return;
        function add(id, label, handler) {
            var b = document.createElement('button');
            if (!b || typeof b.setAttribute !== 'function') return;
            b.type = 'button';
            b.id = id;
            b.className = 'sim-button secondary compact-action tmr-share-action';
            b.setAttribute('data-share', '1');
            b.textContent = label;
            b.addEventListener('click', handler);
            row.appendChild(b);
        }
        add('shareResultsButton', 'Share Results', function () {
            if (window.TMRSimShare && state.simulation) {
                var card = shareCard();
                if (card) { window.TMRSimShare.open(card); return; }
            }
            copyText(shareTextFor(state.simulation), 'Result copied. Paste it anywhere; the link opens this result.');
        });
        add('copyResultButton', 'Copy Result', copyResult);
        add('copyShareLinkButton', 'Copy Share Link', copyShareLink);
    }
    function readShareParams() {
        try {
            if (typeof window === 'undefined' || !window.location || typeof URLSearchParams === 'undefined') return null;
            var p = new URLSearchParams(window.location.search || '');
            var seed = String(p.get('simSeed') || '');
            var away = String(p.get('simAway') || '').toUpperCase(), home = String(p.get('simHome') || '').toUpperCase();
            if (!/^[A-Za-z0-9|._:-]{1,80}$/.test(seed) || !/^[A-Z]{2,3}$/.test(away) || !/^[A-Z]{2,3}$/.test(home)) return null;
            return { seed: seed, away: away, home: home };
        } catch (e) { return null; }
    }

    function teamOption(team) {
        return '<option value="' + escapeHtml(team.id) + '">' + escapeHtml(team.name) + '</option>';
    }
    function ensurePitcherSelection(side, team, context) {
        var options = pitcherOptionsFor(team, side, context);
        var key = side === 'away' ? 'awayPitcherId' : 'homePitcherId';
        var touchedKey = side === 'away' ? 'awayPitcherTouched' : 'homePitcherTouched';
        if (!options.length) {
            state[key] = '';
            return null;
        }
        if (!options.filter(function (pitcher) { return pitcher.id === state[key]; })[0] || (!state[touchedKey] && options[0].verified)) state[key] = options[0].id;
        return options;
    }
    function renderPitcherOptions(side, team, context) {
        var options = ensurePitcherSelection(side, team, context) || [];
        var select = byId(side === 'away' ? 'awayPitcherSelect' : 'homePitcherSelect');
        var meta = byId(side === 'away' ? 'awayPitcherMeta' : 'homePitcherMeta');
        var key = side === 'away' ? 'awayPitcherId' : 'homePitcherId';
        var pitcher = selectedPitcher(side, team, context);
        if (select) {
            select.innerHTML = options.length ? options.map(function (option) { return pitcherOptionTag(option, option.id === state[key]); }).join('') : '<option value="">Starting pitcher list unavailable</option>';
            select.value = state[key] || '';
            select.disabled = !options.length;
        }
        if (meta) meta.textContent = pitcherMeta(pitcher);
        renderPitcherPickerHeadshot(side, pitcher);
    }
    function renderPitcherPickerHeadshot(side, pitcher) {
        try {
            var meta = byId(side === 'away' ? 'awayPitcherMeta' : 'homePitcherMeta');
            if (!meta || !meta.parentNode || typeof document.createElement !== 'function') return;
            var id = side === 'away' ? 'awayPitcherHeadshot' : 'homePitcherHeadshot';
            var holder = byId(id);
            if (!holder || !holder.setAttribute) {
                holder = document.createElement('div');
                holder.id = id;
                holder.className = 'pitcher-picker-hs';
                meta.parentNode.insertBefore(holder, meta);
            }
            if (!pitcher) { holder.innerHTML = ''; return; }
            holder.innerHTML = headshotHtml(pitcher.mlbId, pitcher.name, 40, 'pp-hs') + '<span><strong>' + escapeHtml(pitcher.name) + '</strong><small>' + escapeHtml(pitcher.confirmed ? 'Probable starter' : 'Selected starter') + '</small></span>';
        } catch (e) { }
    }

    function renderSelectors() {
        var awayTeams = poolTeams(state.awayPool);
        var homeTeams = poolTeams(state.homePool);
        if (!findTeamInPool(state.awayTeamId, state.awayPool)) state.awayTeamId = awayTeams[0] ? awayTeams[0].id : '';
        if (!findTeamInPool(state.homeTeamId, state.homePool)) state.homeTeamId = homeTeams[1] ? homeTeams[1].id : (homeTeams[0] ? homeTeams[0].id : '');
        if (state.awayTeamId === state.homeTeamId && homeTeams.length > 1) state.homeTeamId = homeTeams.filter(function (team) { return team.id !== state.awayTeamId; })[0].id;

        var awayPoolSelect = byId('awayPoolSelect');
        var homePoolSelect = byId('homePoolSelect');
        var awaySelect = byId('awayTeamSelect');
        var homeSelect = byId('homeTeamSelect');
        if (awayPoolSelect) awayPoolSelect.value = state.awayPool;
        if (homePoolSelect) homePoolSelect.value = state.homePool;
        if (awaySelect) {
            awaySelect.disabled = false;
            awaySelect.innerHTML = awayTeams.map(teamOption).join('');
            awaySelect.value = state.awayTeamId;
        }
        if (homeSelect) {
            homeSelect.disabled = false;
            homeSelect.innerHTML = homeTeams.map(teamOption).join('');
            homeSelect.value = state.homeTeamId;
        }

        var away = findTeamInPool(state.awayTeamId, state.awayPool);
        var home = findTeamInPool(state.homeTeamId, state.homePool);
        setLiveInputsForMatchup(away, home);
        renderPitcherOptions('away', away, state.activeLiveContext);
        renderPitcherOptions('home', home, state.activeLiveContext);
        renderTeamIdentity('awayPickerIdentity', away, 'Team A');
        renderTeamIdentity('homePickerIdentity', home, 'Team B');
        setLogo('awayHeaderLogo', away, 'header-logo');
        setLogo('homeHeaderLogo', home, 'header-logo');
        setLogo('awayScoreLogo', away, 'score-logo');
        setLogo('homeScoreLogo', home, 'score-logo');
        applyAccent('awayPickerIdentity', away);
        applyAccent('homePickerIdentity', home);
        applyAccent('resultCard', away);
        setText('awayTeamMeta', teamMeta(away));
        setText('homeTeamMeta', teamMeta(home));
        setText('selectedMatchupTitle', away && home ? away.name + ' vs ' + home.name : 'Choose two teams');
        setText('awayHeaderName', away ? away.name : 'Select Team A');
        setText('homeHeaderName', home ? home.name : 'Select Team B');
        setText('awayHeaderMeta', teamMeta(away));
        setText('homeHeaderMeta', teamMeta(home));
        setText('awayEraBadge', eraLabel(away));
        setText('homeEraBadge', eraLabel(home));
        renderDataModeStatus();
        setText('simBoardMessage', 'Baseline simulator loaded: Team A has ' + awayTeams.length + ' ' + (state.awayPool === 'historical' ? 'classic' : 'current') + ' teams; Team B has ' + homeTeams.length + ' ' + (state.homePool === 'historical' ? 'classic' : 'current') + ' teams.');
        setText('modeHelpText', modeHelpText());

        var run = byId('runSimulationButton');
        if (run) run.disabled = !(away && home && away.id !== home.id);
        var current = byId('currentModeButton');
        var historical = byId('historicalModeButton');
        var mixed = byId('mixedModeButton');
        if (current) current.classList.toggle('active', state.preset === 'current');
        if (historical) historical.classList.toggle('active', state.preset === 'historical');
        if (mixed) mixed.classList.toggle('active', state.preset === 'mixed');
    }

    function liveDataUpdatedAt() {
        var newest = 0;
        function consider(v) {
            if (v === undefined || v === null) return;
            var t = typeof v === 'number' ? v : new Date(v).getTime();
            if (Number.isFinite(t) && t > newest) newest = t;
        }
        [state.liveContext, state.activeLiveContext].forEach(function (ctx) {
            if (!ctx) return;
            consider(ctx.loadedAt);
            consider(ctx.todaySchedule && ctx.todaySchedule.fetchedAt);
            var rosters = ctx.teamRosters;
            if (rosters) Object.keys(rosters).forEach(function (k) {
                consider(rosters[k] && rosters[k].fetchedAt);
            });
        });
        return newest > 0 ? newest : null;
    }
    function liveDataUpdatedLabel() {
        var ts = liveDataUpdatedAt();
        if (!ts) return '';
        try { return 'MLB roster/schedule data last updated ' + new Date(ts).toLocaleString() + '.'; }
        catch (e) { return ''; }
    }
    function renderDataModeStatus() {
        var verifiedCount = verifiedLiveInputs().length;
        var updated = liveDataUpdatedLabel();
        setText('simDataSourceTitle', verifiedCount ? 'Verified input mode' : 'Baseline ratings mode');
        setText('simDataSourceDetail', (verifiedCount ? 'Using verified live inputs where available plus baseline ratings.' : 'Using internal baseline team ratings and historical context only.') + (updated ? ' ' + updated : ''));
        setText('dataModeBadge', dataModeLabel());
        setText('dataModeDetail', dataModeDetail());
        var grid = byId('liveInputGrid');
        if (!grid) return;
        var verified = verifiedLiveInputs();
        if (!verified.length) {
            grid.innerHTML = '<div class="data-note-line">Verified live inputs appear when available. This simulator currently uses baseline team and starter profiles when verified live feeds are unavailable.</div>';
            return;
        }
        grid.innerHTML = '<div class="data-note-line"><strong>Verified sources used:</strong> ' + escapeHtml(verified.map(function (source) { return source.label; }).join(', ')) + '. Missing live feeds are not guessed or displayed as facts.</div>';
    }

    function renderComparison(result) {
        var container = byId('comparisonGrid');
        if (!container) return;
        if (!result) {
            container.innerHTML = '<div class="sim-empty">Run a simulation to compare team strength, offense, pitching/run prevention, and volatility.</div>';
            return;
        }
        var rows = [
            ['Overall Strength', Math.round(strength(result.away)), Math.round(strength(result.home))],
            ['Offense', result.away.offense, result.home.offense],
            ['Run Prevention', result.away.runPrevention, result.home.runPrevention],
            ['Starting Pitching', result.away.startingPitching, result.home.startingPitching],
            ['Bullpen', result.away.bullpen, result.home.bullpen],
            ['Volatility', Math.round(result.away.volatility * 100), Math.round(result.home.volatility * 100)]
        ];
        container.innerHTML = rows.map(function (row) {
            return '<article class="comparison-card"><h3>' + escapeHtml(row[0]) + '</h3>' +
                '<div class="comparison-bar"><span style="width:' + clamp(row[1], 8, 100) + '%"></span><strong>' + row[1] + '</strong></div>' +
                '<div class="comparison-bar home"><span style="width:' + clamp(row[2], 8, 100) + '%"></span><strong>' + row[2] + '</strong></div></article>';
        }).join('');
    }

    function renderInputStatus(result) {
        var container = byId('inputSummary');
        if (!container) return;
        var one = result ? onePrediction(result) : null;
        var usedSources = result && result.dataSourcesUsed && result.dataSourcesUsed.length ? result.dataSourcesUsed.join(', ') : 'Internal baseline team ratings';
        var rows = result ? [
            ['Model favorite', winnerText(result, one)],
            [averageLabel(result), scoreText(result, one, ', ')],
            ['Projected total', one.total],
            ['Starting pitchers', result.away.name + ': ' + (result.awayPitcher ? result.awayPitcher.name : 'Roster temporarily unavailable') + ' / ' + result.home.name + ': ' + (result.homePitcher ? result.homePitcher.name : 'Roster temporarily unavailable')],
            ['Run environment', result.runEnvironment],
            ['Simulation mode', result.simulationMode],
            ['Data mode', result.dataMode],
            ['Data sources used', usedSources],
            ['Offensive edge', result.offensiveEdge],
            ['Pitching edge', result.pitchingEdge],
            ['Run prevention edge', result.runPreventionEdge],
            ['Era adjustment', result.eraAdjustment],
            ['Confidence band', result.confidenceBand],
            ['Volatility', result.volatility],
            ['SportsDataIO', 'Not used for this estimate'],
            ['Backend live projection', backendProjectionSummary()],
            ['Sportsbook odds', result.dataSourcesUsed.indexOf('Sportsbook odds') !== -1 ? 'Verified backend board snapshot used as context' : 'Not used / not invented'],
            ['Official records', 'Excluded from picks and records']
        ] : [
            ['Dataset', 'Internal baseline team ratings'],
            ['Starting pitchers', 'Choose starters for both teams'],
            ['Data mode', dataModeLabel()],
            ['Live inputs', 'Shown only when matched to verified sources'],
            ['Backend live projection', backendProjectionSummary()],
            ['Sportsbook odds', 'Not used / not invented'],
            ['Official records', 'Excluded from picks and records']
        ];
        if (result && result.starterRunStep && result.awayPitcher && result.homePitcher) {
            var step = result.starterRunStep;
            function formatStep(n) {
                if (Math.abs(n) < 0.005) return '0.00';
                return (n > 0 ? '+' : '') + n.toFixed(2);
            }
            if (Number.isFinite(step.away) && Number.isFinite(step.home)) {
                rows.splice(4, 0, ['Starter adjustment to opponent runs',
                    result.homePitcher.name + ' vs ' + result.away.name + ' ' + formatStep(step.away) + ' / ' +
                    result.awayPitcher.name + ' vs ' + result.home.name + ' ' + formatStep(step.home) +
                    '. Before park, weather and game total adjustments. This is one input to the final score.']);
            }
        }
        container.innerHTML = rows.map(function (row) {
            return '<div><strong>' + escapeHtml(row[0]) + '</strong><span>' + escapeHtml(row[1]) + '</span></div>';
        }).join('');
    }

    function renderNotes(result) {
        var list = byId('matchupNotes');
        if (!list) return;
        var one = result ? onePrediction(result) : null;
        var liveFactorNotes = result && result.liveFactors && result.liveFactors.length ? result.liveFactors : [];
        var fallbackOnly = !result || !result.dataSourcesUsed || !result.dataSourcesUsed.length;
        var notes = result ? [
            result.dataSourcesUsed.indexOf('Sportsbook odds') !== -1 ? 'Simulation-based estimate with a verified market snapshot included as context; this is not a betting edge.' : 'Simulation-based estimate, not sportsbook odds or provider projection.',
            'Model favorite: ' + winnerText(result, one) + '.',
            'Starting Pitchers: ' + result.away.name + ': ' + (result.awayPitcher ? result.awayPitcher.name : 'Roster temporarily unavailable') + '; ' + result.home.name + ': ' + (result.homePitcher ? result.homePitcher.name : 'Roster temporarily unavailable') + '.',
            'Projected score: ' + scoreText(result, one, ', ') + '. Model spread: ' + one.spread + '. Projected total: ' + one.total + '.',
            'Simulation mode used: ' + result.simulationMode + '.',
            'Data mode used: ' + result.dataMode + '.',
            'Era adjustment: ' + result.eraAdjustment + '.',
            'Confidence band: ' + result.confidenceBand + ' based only on internal simulation strength.',
            'Data sources used: ' + (result.dataSourcesUsed.length ? result.dataSourcesUsed.join(', ') : 'Internal baseline team ratings only') + '.',
            'Data limitations: ' + result.dataLimitations,
            fallbackOnly ? 'Baseline simulator profiles are used when verified live feeds are unavailable.' : 'Live context is used only for verified sources; missing feeds are not guessed.'
        ].concat(liveFactorNotes) : [
            'Choose a mode, select two teams, and run the simulator. Current and historical options are loaded locally, so failed provider data will not block this tool.',
            'Simulator baselines are internal ratings. They are not SportsDataIO data, sportsbook odds, betting-edge claims, official picks, or graded records.'
        ];
        list.innerHTML = notes.map(function (note) { return '<li>' + escapeHtml(note) + '</li>'; }).join('');
    }
    function sum(values) {
        return values.reduce(function (total, value) { return total + Number(value || 0); }, 0);
    }
    function lineupStatusChip(players) {
        var info = players && players.lineupStatus;
        // Standardized top-level labels (June 4, 2026): CONFIRMED only when the
        // source actually confirms (today's game live/final); everything else is
        // PROJECTED with its detail; missing data is LINEUP UNAVAILABLE, never faked.
        if (!info || !info.badge) {
            return '<span class="lineup-status-chip" data-lineup-status="fallback">LINEUP UNAVAILABLE</span>';
        }
        var tone = info.status === 'confirmed' ? 'confirmed' : (info.status === 'posted' ? 'posted' : (info.status === 'historical' ? 'historical' : 'fallback'));
        var prefix = info.status === 'confirmed' ? 'Confirmed lineup' : 'Projected lineup';
        return '<span class="lineup-status-chip" data-lineup-status="' + escapeAttr(tone) + '">' + prefix + ': ' + escapeHtml(info.badge) + '</span>';
    }
    // LINEUP_BANNER_20261001: one plain sentence saying whether this batting order
    // is MLB's posted order or a projection, so nobody mistakes one for the other.
    function lineupBannerHtml(info) {
        if (!info || info.status === 'historical') return '';
        var tone, text;
        if (info.status === 'confirmed') { tone = 'confirmed'; text = 'Confirmed lineup from MLB.'; }
        else if (info.status === 'posted') { tone = 'posted'; text = 'Lineup posted by MLB for today\'s game.'; }
        else if (info.status === 'usual') { tone = 'projected'; text = 'No game scheduled, so this is the club\'s usual ' + LINEUP_USAGE_SEASON + ' order with today\'s roster.'; }
        else { tone = 'projected'; text = 'Lineup not posted yet, using projected lineup.'; }
        if (info.injuryListFailed) text += ' Injury list did not load, so players on the injured list may still appear.';
        var ts = info.lineupFetchedAt || info.rosterFetchedAt;
        var stale = ts && (Date.now() - ts) > 6 * 3600000;
        return '<p class="lineup-banner" data-lineup-banner="' + tone + (stale ? ' stale' : '') + '"><span class="lineup-banner-dot" aria-hidden="true"></span>' + escapeHtml(text) + (stale ? ' Refresh the page for the latest lineup.' : '') + '</p>';
    }
    // PROJECTED BOX SCORE: one whole line per player that adds up to the projected score. Each
    // number is the player's average rounded up or down, so the columns meet the team totals, and
    // one team's pitchers allow exactly what the other team's batters do.
    var BOX_BAT_HEAD = [['ab', 'AB', 'At bats'], ['r', 'R', 'Runs'], ['h', 'H', 'Hits'], ['rbi', 'RBI', 'Runs batted in'], ['hr', 'HR', 'Home runs'], ['bb', 'BB', 'Walks'], ['so', 'SO', 'Strikeouts']];
    var BOX_PIT_HEAD = [['outs', 'IP', 'Innings pitched'], ['h', 'H', 'Hits allowed'], ['r', 'R', 'Runs allowed'], ['er', 'ER', 'Earned runs'], ['bb', 'BB', 'Walks'], ['so', 'SO', 'Strikeouts'], ['hr', 'HR', 'Home runs allowed']];
    // Whole numbers that add up to total. low holds the least each one may be.
    function wholeColumn(values, total, low) {
        low = low || values.map(function () { return 0; });
        var out = values.map(function (v, i) { return Math.max(low[i], Math.floor(v + 1e-9)); });
        function sum() { return out.reduce(function (a, b) { return a + b; }, 0); }
        function step(by) {
            var best = -1;
            out.forEach(function (v, i) {
                if (by < 0 && v <= low[i]) return;
                if (best < 0 || by * (values[i] - v) > by * (values[best] - out[best])) best = i;
            });
            if (best >= 0) out[best] += by;
            return best >= 0;
        }
        while (values.length && sum() < total) step(1);
        while (sum() > total && step(-1)) { /* down to the total */ }
        return out;
    }
    function projectedBox(result, one) {
        var played = playedBox(result);
        if (played) return played;
        var box = {};
        function put(rows, key, values) { rows.forEach(function (r, i) { r[key] = values[i]; }); }
        function get(rows, key) { return rows.map(function (r) { return Number(r[key] || 0); }); }
        ['away', 'home'].forEach(function (side) {
            var avg = result.averages[side], runs = Number(one[side]), t = avg.team;
            var arms = result.averages[side === 'away' ? 'home' : 'away'];
            // The home team does not bat in the ninth when it is ahead.
            var outs = side === 'home' && one.winner === 'home' ? 24 : 27;
            function whole(key) { return Math.round(Number(t[key] || 0)); }
            var team = { r: runs, hr: Math.min(whole('hr'), runs), bb: whole('bb'), so: whole('so') };
            if (t.e != null) team.e = whole('e'); /* results saved before errors were averaged have none */
            team.h = Math.max(whole('h'), team.hr, runs - team.bb);
            team.rbi = Math.max(team.hr, Math.min(whole('rbi'), runs));
            team.ab = Math.max(team.h + team.so, Math.min(whole('ab'), team.h + outs));
            var men = avg.batters.map(function (b) { return Object.assign({}, b); });
            put(men, 'hr', wholeColumn(get(avg.batters, 'hr'), team.hr));
            ['r', 'h', 'rbi'].forEach(function (k) { put(men, k, wholeColumn(get(avg.batters, k), team[k], get(men, 'hr'))); });
            ['bb', 'so'].forEach(function (k) { put(men, k, wholeColumn(get(avg.batters, k), team[k])); });
            put(men, 'ab', wholeColumn(get(avg.batters, 'ab'), team.ab, men.map(function (m) { return m.h + m.so; })));
            box[side] = Object.assign(box[side] || {}, { batters: men, team: team });

            var staff = { outs: outs, h: team.h, r: runs, bb: team.bb, so: team.so, hr: team.hr,
                er: Math.max(team.hr, Math.min(runs, Math.round(Number(arms.staff.er || 0) / (Number(arms.staff.r) || 1) * runs))) };
            var pit = arms.pitchers.map(function (p) { return { name: p.name }; });
            function split(key, low) {
                var had = get(arms.pitchers, key), all = had.reduce(function (a, b) { return a + b; }, 0) || 1;
                put(pit, key, wholeColumn(had.map(function (v) { return v / all * staff[key]; }), staff[key], low));
            }
            split('hr');
            split('er', get(pit, 'hr'));
            split('r', get(pit, 'er'));
            split('h', get(pit, 'hr'));
            split('bb');
            split('so');
            split('outs', get(pit, 'so'));
            var other = side === 'away' ? 'home' : 'away';
            box[other] = Object.assign(box[other] || {}, { pitchers: pit, staff: staff });
        });
        return box;
    }
    function boxText(row, key) {
        return key === 'outs' ? Math.floor(row.outs / 3) + '.' + row.outs % 3 : String(row[key]);
    }
    function boxRow(label, row, head, cls) {
        return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th scope="row">' + label + '</th>' + head.map(function (c) {
            return '<td>' + boxText(row, c[0]) + '</td>';
        }).join('') + '</tr>';
    }
    function boxTable(cls, first, head, rows) {
        return '<div class="player-table-wrap"><table class="player-box-table ' + cls + '"><thead><tr><th>' + first + '</th>' +
            head.map(function (c) { return '<th title="' + c[2] + '">' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    function battingTableSection(result, side, lines, one) {
        var team = result[side], avg = lines[side], players = result.boxScore.players[side] || {};
        if (!avg.batters.length) return '';
        var positions = assignLineupPositions(avg.batters);
        var freshness = lineupFreshnessNote(players.lineupStatus);
        return '<section class="player-team-box boxteam" data-side="' + side + '"' + boxTeamAttrs(team) + '><div class="team-box-header">' + logoMarkup(team, 'bx-team-logo') + '<p class="team-box-label">' + escapeHtml(team.name) + '<span class="tbl-x"> (' + escapeHtml(team.abbreviation) + ') Batting</span></p>' + lineupStatusChip(players) + '<span class="bxscore' + (one.winner === side ? ' lead' : '') + '">' + escapeHtml(String(one[side])) + '</span></div>' +
            (players.rosterSource ? '<p class="player-source-note">Lineup source: ' + escapeHtml(players.rosterSource) + '.</p>' : '') +
            lineupBannerHtml(players.lineupStatus) + (freshness ? '<p class="player-source-note lineup-freshness-note">' + escapeHtml(freshness) + '</p>' : '') +
            boxTable('bx-bat-table', 'Batter', BOX_BAT_HEAD, avg.batters.map(function (row, i) {
                var plain = row.playerName || String(row.name || '').replace(/\s*\([^)]*\)\s*$/, '');
                return boxRow('<span class="bx-slot">' + (row.slot + 1) + '</span> ' + headshotHtml(row.mlbId, plain, 26, 'bx-hs') + '<span class="bx-pname">' + escapeHtml(plain) + '</span> <span class="bx-pos">' + escapeHtml(positions[i] || row.rawPos || '') + '</span>', row, BOX_BAT_HEAD);
            }).join('') + boxRow('Team', avg.team, BOX_BAT_HEAD, 'totals-row')) + '</section>';
    }
    function pitchingTableSection(result, side, lines) {
        var team = result[side], avg = lines[side];
        return '<section class="player-team-box boxteam bx-arms" data-side="' + side + '"' + boxTeamAttrs(team) + '><div class="team-box-header">' + logoMarkup(team, 'bx-team-logo') + '<p class="team-box-label">' + escapeHtml(team.name) + ' Pitching</p></div>' +
            boxTable('bx-pit-table', 'Pitcher', BOX_PIT_HEAD, avg.pitchers.map(function (row) {
                return boxRow('<span class="bx-pname">' + escapeHtml(row.name) + '</span>', row, BOX_PIT_HEAD);
            }).join('') + boxRow('Team', avg.staff, BOX_PIT_HEAD, 'totals-row')) + '</section>';
    }
    // MLB_ESPN_BOX_20261209: the lines of the one simulated game,
    // read off its own box score. null when the result carries no finished game.
    function playedBox(result) {
        var bs = result && result.boxScore;
        if (!bs || !bs.players || !bs.eventLog || !bs.away || !bs.home || (bs.gameStatus || 'final') !== 'final') return null;
        // A result saved with an older box that is not the shown game keeps its averages.
        if (!playedGame(result)) return null;
        function tot(rows, k) { return rows.reduce(function (t, r) { return t + (Number(r[k]) || 0); }, 0); }
        var box = {};
        ['away', 'home'].forEach(function (side) {
            var p = bs.players[side] || {}, line = bs[side];
            var men = (p.batters || []).map(function (b) { return Object.assign({}, b); });
            var arms = (p.pitchers || []).map(function (q) { return Object.assign({}, q, { name: plainPlayerName(q.name) }); });
            var team = { ab: tot(men, 'ab'), r: line.runs, h: line.hits, rbi: tot(men, 'rbi'), hr: tot(men, 'hr'), bb: tot(men, 'bb'), so: tot(men, 'so'), e: line.errors };
            var staff = {};
            ['outs', 'h', 'r', 'er', 'bb', 'so', 'hr', 'pitches', 'strikes', 'bf'].forEach(function (k) { staff[k] = tot(arms, k); });
            box[side] = { batters: men, team: team, pitchers: arms, staff: staff, innings: (line.innings || []).slice(0, bs.totalInnings), played: true };
        });
        if (bs.homeSkippedFinal && box.home.innings.length === bs.totalInnings - 1) box.home.innings.push('X');
        return box;
    }
    function plainPlayerName(n) { return String(n || '').replace(/\s*\([^)]*\)\s*$/, ''); }
    function seasonRate(v) {
        if (v === null || v === undefined || v === '' || !isFinite(Number(v))) return '';
        return Number(v).toFixed(3).replace(/^0(?=\.)/, '');
    }
    function seasonEra(v) {
        return v === null || v === undefined || v === '' || !isFinite(Number(v)) ? '' : Number(v).toFixed(2);
    }
    function fairMoneyline(pct) {
        var p = Number(pct) / 100;
        if (!(p > 0 && p < 1)) return '';
        return p >= 0.5 ? String(-Math.round(100 * p / (1 - p))) : '+' + Math.round(100 * (1 - p) / p);
    }
    var PA_VERB = { '1B': 'singled', '2B': 'doubled', '3B': 'tripled', HR: 'homered', K: 'struck out', BB: 'walked', IBB: 'was intentionally walked',
        HBP: 'was hit by a pitch', E: 'reached on an error', GIDP: 'grounded into a double play', SF: 'hit a sacrifice fly', SH: 'sacrificed' };
    function paVerb(e) {
        var c = e.result && e.result.code;
        if (PA_VERB[c]) return PA_VERB[c];
        var t = e.result && e.result.bip && e.result.bip.type;
        return { GB: 'grounded out', FB: 'flied out', LD: 'lined out', PU: 'popped out' }[t] || 'made an out';
    }
    // W, L and S for the shown game. The save is the scoring rule: the last pitcher of the winning
    // club, not the winner, who came in with a lead of three or fewer and got three outs, or with the
    // tying run on base, at bat or on deck, or who pitched three innings, and never gave up the lead.
    function playedDecisions(bs) {
        var dec = {};
        if (bs.derivedWinPitcherName) dec[bs.derivedWinPitcherName] = 'W';
        if (bs.derivedLosePitcherName) dec[bs.derivedLosePitcherName] = 'L';
        var won = bs.away.runs > bs.home.runs ? 'away' : bs.home.runs > bs.away.runs ? 'home' : null;
        var arms = won && bs.players[won] && bs.players[won].pitchers || [];
        var last = arms[arms.length - 1], name = last && plainPlayerName(last.name);
        if (!last || arms.length < 2 || dec[name]) return dec;
        var other = won === 'away' ? 'home' : 'away', ev = bs.eventLog.events, at = -1;
        ev.forEach(function (e, i) { if (e.eventType === 'SUB' && e.fieldingTeam === won && e.substitutionData && e.substitutionData.role === 'P' && e.substitutionData['in'] === name) at = i; });
        if (at < 0) return dec;
        var s = ev[at].scoreBefore || {}, lead = (s[won] || 0) - (s[other] || 0);
        var on = (ev[at].baseStateBefore || []).filter(function (x) { return x !== null && x !== undefined; }).length;
        var held = ev.slice(at).every(function (e) { var a = e.scoreAfter; return !a || e.fieldingTeam !== won || a[won] > a[other]; });
        if (held && lead > 0 && ((lead <= 3 && last.outs >= 3) || lead <= on + 2 || last.outs >= 9)) dec[name] = 'S';
        return dec;
    }
    // The ESPN game notes, every one counted off the game's own play log.
    function playedNotes(result, box) {
        var bs = result.boxScore, ev = bs.eventLog.events;
        var notes = { away: { batting: [], running: [], fielding: [] }, home: { batting: [], running: [], fielding: [] }, pitching: [] };
        function group(list, key, show) {
            var order = [], by = {};
            list.forEach(function (x) { var k = key(x); if (!by[k]) { by[k] = []; order.push(k); } by[k].push(x); });
            return order.map(function (k) { return show(k, by[k]); }).join('; ');
        }
        function named(list) { return group(list, function (x) { return x; }, function (k, xs) { return k + (xs.length > 1 ? ' ' + xs.length : ''); }); }
        function detail(list, text) { return group(list, function (x) { return x.who; }, function (k, xs) { var seen = [], cnt = {}; xs.map(text).forEach(function (t) { if (!cnt[t]) { cnt[t] = 0; seen.push(t); } cnt[t]++; }); return k + (xs.length > 1 ? ' ' + xs.length : '') + ' (' + seen.map(function (t) { return t + (cnt[t] > 1 ? ' ' + cnt[t] : ''); }).join(', ') + ')'; }); }
        function add(arr, label, text) { if (text) arr.push([label, text]); }
        var pa = ev.filter(function (e) { return e.eventType === 'PA' && e.result; });
        ['away', 'home'].forEach(function (side) {
            var n = notes[side], mine = pa.filter(function (e) { return e.battingTeam === side; });
            function code(c) { return mine.filter(function (e) { return e.result.code === c; }); }
            function off(e) { return { who: e.batterId, e: e }; }
            add(n.batting, '2B', detail(code('2B').map(off), function (x) { return 'off ' + x.e.pitcherId; }));
            add(n.batting, '3B', detail(code('3B').map(off), function (x) { return 'off ' + x.e.pitcherId; }));
            add(n.batting, 'HR', detail(code('HR').map(off), function (x) {
                var on = (x.e.baseStateBefore || []).filter(function (b) { return b !== null && b !== undefined; }).length;
                return evOrdinal(x.e.inning) + ' inning off ' + x.e.pitcherId + ', ' + on + ' on, ' + x.e.outsBefore + ' out';
            }));
            var rbi = [], two = [];
            mine.forEach(function (e) {
                var k = (e.runsScored || []).filter(function (x) { return x.rbiCredited; }).length;
                for (var i = 0; i < k; i++) { rbi.push(e.batterId); if (e.outsBefore === 2) two.push(e.batterId); }
            });
            add(n.batting, 'RBI', named(rbi));
            add(n.batting, '2-out RBI', named(two));
            add(n.batting, 'SF', named(code('SF').map(function (e) { return e.batterId; })));
            add(n.batting, 'SAC', named(code('SH').map(function (e) { return e.batterId; })));
            add(n.batting, 'GIDP', named(code('GIDP').map(function (e) { return e.batterId; })));
            var risp = {}, rispOrder = [], rh = 0, rab = 0;
            mine.forEach(function (e) {
                var b = e.baseStateBefore || [], c = e.result.code;
                if (!((b[1] !== null && b[1] !== undefined) || (b[2] !== null && b[2] !== undefined))) return;
                if (c === 'BB' || c === 'IBB' || c === 'HBP' || c === 'SF' || c === 'SH') return;
                var hit = c === '1B' || c === '2B' || c === '3B' || c === 'HR' ? 1 : 0;
                if (!risp[e.batterId]) { risp[e.batterId] = { h: 0, ab: 0 }; rispOrder.push(e.batterId); }
                risp[e.batterId].h += hit; risp[e.batterId].ab++; rh += hit; rab++;
            });
            add(n.batting, 'Team RISP', rab ? rh + '-for-' + rab + ' (' + rispOrder.map(function (k) { return k + ' ' + risp[k].h + '-for-' + risp[k].ab; }).join(', ') + ')' : '0-for-0');
            add(n.batting, 'Team LOB', String(ev.reduce(function (t, e) { return t + (e.eventType === 'INNING_END' && e.battingTeam === side ? Number(e.lob) || 0 : 0); }, 0)));
            var steals = ev.filter(function (e) { return e.eventType === 'STEAL' && e.battingTeam === side; });
            function stole(safe) {
                return detail(steals.filter(function (e) { return !!e.safe === safe; }).map(function (e) { return { who: e.runnerId, e: e }; }),
                    function (x) { return x.e.base + ' base off ' + x.e.pitcherId; });
            }
            add(n.running, 'SB', stole(true));
            add(n.running, 'CS', stole(false));
            add(n.running, 'PO', detail(ev.filter(function (e) { return e.eventType === 'PICKOFF' && e.battingTeam === side; }).map(function (e) { return { who: e.runnerId, e: e }; }),
                function (x) { return (x.e.base || '1st') + ' base by ' + x.e.pitcherId; }));
            // Errors go to whoever was playing that position when the ball was hit to it.
            var at = {}, subAt = playedSubPositions(bs, side);
            (bs.players[side].batters || []).forEach(function (b) { if (!b.sub && b.rawPos) at[b.rawPos] = b.playerName || plainPlayerName(b.name); });
            var errs = [], dp = 0;
            ev.forEach(function (e) {
                if (e.eventType === 'SUB' && e.subjectTeam === side && e.substitutionData && subAt[e.substitutionData['in']]) at[subAt[e.substitutionData['in']].pos] = e.substitutionData['in'];
                if (e.eventType !== 'PA' || e.fieldingTeam !== side || !e.result) return;
                if (e.result.code === 'GIDP' || e.result.airDp) dp++;
                if (e.result.code !== 'E' && !e.result.advError) return;
                var f = e.result.bip && e.result.bip.field;
                f = f === 'LCF' || f === 'RCF' ? 'CF' : f;
                errs.push(f === 'P' ? e.pitcherId : at[f] || (f ? f : 'Team'));
            });
            add(n.fielding, 'E', named(errs));
            add(n.fielding, 'DP', dp ? String(dp) : '');
        });
        var arms = box.away.pitchers.concat(box.home.pitchers);
        function each(fn) { return arms.map(fn).filter(Boolean).join(', '); }
        add(notes.pitching, 'WP', named(ev.filter(function (e) { return e.eventType === 'WILD_PITCH'; }).map(function (e) { return e.pitcherId; })));
        add(notes.pitching, 'Balk', named(ev.filter(function (e) { return e.eventType === 'BALK'; }).map(function (e) { return e.pitcherId; })));
        add(notes.pitching, 'HBP', group(pa.filter(function (e) { return e.result.code === 'HBP'; }), function (e) { return e.batterId; }, function (k, xs) { return k + ' (by ' + xs.map(function (e) { return e.pitcherId; }).join(', ') + ')'; }));
        add(notes.pitching, 'IBB', group(pa.filter(function (e) { return e.result.code === 'IBB'; }), function (e) { return e.batterId; }, function (k, xs) { return k + ' (by ' + xs.map(function (e) { return e.pitcherId; }).join(', ') + ')'; }));
        add(notes.pitching, 'Pitches-strikes', each(function (p) { return p.pitches != null ? p.name + ' ' + p.pitches + '-' + (p.strikes || 0) : ''; }));
        var gofo = {};
        pa.forEach(function (e) {
            var c = e.result.code, t = e.result.bip && e.result.bip.type;
            if (c !== 'OUT' && c !== 'GIDP' && c !== 'SF' && c !== 'SH') return;
            var g = gofo[e.pitcherId] || (gofo[e.pitcherId] = { go: 0, fo: 0 });
            if (t === 'GB' || c === 'GIDP' || c === 'SH') g.go++; else g.fo++;
        });
        add(notes.pitching, 'Groundouts-flyouts', each(function (p) { var g = gofo[p.name] || { go: 0, fo: 0 }; return p.name + ' ' + g.go + '-' + g.fo; }));
        add(notes.pitching, 'Batters faced', each(function (p) { return p.bf != null ? p.name + ' ' + p.bf : ''; }));
        add(notes.pitching, 'Inherited runners-scored', each(function (p) { return p.ir ? p.name + ' ' + p.ir + '-' + (p.irs || 0) : ''; }));
        return notes;
    }
    // Pinch hitters and runners carry a letter, explained under the table, as in a printed box.
    // Where each substitute plays. A player who comes in for the DH stays the DH.
    function playedSubPositions(bs, side) {
        var cur = {}, out = {};
        (bs.players[side].batters || []).forEach(function (b) { if (!b.sub && b.rawPos) cur[b.playerName || plainPlayerName(b.name)] = b.rawPos; });
        bs.eventLog.events.forEach(function (e) {
            var d = e.substitutionData;
            if (e.eventType !== 'SUB' || e.subjectTeam !== side || !d || d.role === 'P' || !d.position) return;
            var pos = cur[d.out] === 'DH' ? 'DH' : d.position;
            cur[d['in']] = pos;
            out[d['in']] = { role: d.role, pos: pos };
        });
        return out;
    }
    function playedSubNotes(result, side) {
        var ev = result.boxScore.eventLog.events, out = {}, list = [], letter = 0;
        ev.forEach(function (e, i) {
            var d = e.substitutionData;
            if (e.eventType !== 'SUB' || e.subjectTeam !== side || !d || (d.role !== 'PH' && d.role !== 'PR')) return;
            var tag = String.fromCharCode(97 + letter++), what;
            if (d.role === 'PR') what = 'ran for ' + d.out;
            else {
                var next = ev.slice(i + 1).filter(function (x) { return x.eventType === 'PA' && x.batterId === d['in']; })[0];
                what = (next ? paVerb(next) : 'batted') + ' for ' + d.out;
            }
            out[d['in']] = tag;
            list.push(tag + '-' + what + ' in the ' + evOrdinal(e.inning));
        });
        return { tag: out, list: list };
    }
    var ESPN_BAT_HEAD = [['ab', 'AB', 'At bats'], ['r', 'R', 'Runs'], ['h', 'H', 'Hits'], ['rbi', 'RBI', 'Runs batted in'], ['hr', 'HR', 'Home runs'], ['bb', 'BB', 'Walks'], ['so', 'K', 'Strikeouts']];
    var ESPN_PIT_HEAD = [['outs', 'IP', 'Innings pitched'], ['h', 'H', 'Hits allowed'], ['r', 'R', 'Runs allowed'], ['er', 'ER', 'Earned runs'], ['bb', 'BB', 'Walks'], ['so', 'K', 'Strikeouts'], ['hr', 'HR', 'Home runs allowed']];
    function espnHead(first, head, tail) {
        return '<thead><tr><th>' + first + '</th>' + head.map(function (c) { return '<th title="' + c[2] + '">' + c[1] + '</th>'; }).join('') +
            tail.map(function (c) { return '<th' + (c[2] === false ? '' : ' class="bx-season"') + ' title="' + c[1] + '">' + c[0] + '</th>'; }).join('') + '</tr></thead>';
    }
    function espnCells(row, head) { return head.map(function (c) { return '<td>' + boxText(row, c[0]) + '</td>'; }).join(''); }
    function noteBlock(title, rows) {
        if (!rows.length) return '';
        return '<div class="bx-notes"><div class="bx-nh">' + title + '</div>' + rows.map(function (r) {
            return '<div class="bx-note"><b>' + escapeHtml(r[0]) + ':</b> ' + escapeHtml(r[1]) + '</div>';
        }).join('') + '</div>';
    }
    function espnHitting(result, side, lines, one, notes) {
        var team = result[side], box = lines[side], players = result.boxScore.players[side] || {};
        if (!box.batters.length) return '';
        var subs = playedSubNotes(result, side), subAt = playedSubPositions(result.boxScore, side);
        var rows = box.batters.map(function (b) {
            var plain = b.playerName || plainPlayerName(b.name), tag = subs.tag[plain], sp = b.sub && subAt[plain];
            return '<tr' + (b.sub ? ' class="bx-sub"' : '') + '><th scope="row">' + (tag ? '<span class="bx-pos">' + tag + '-</span>' : '') +
                '<span class="bx-pname">' + escapeHtml(plain) + '</span> <span class="bx-pos">' + escapeHtml(sp ? (sp.role === 'PH' || sp.role === 'PR' ? sp.role + '-' : '') + sp.pos : (b.rawPos || '')) + '</span></th>' +
                espnCells(b, ESPN_BAT_HEAD) + '<td class="bx-season">' + seasonRate(b.seasonAvg) + '</td><td class="bx-season">' + seasonRate(b.seasonObp) + '</td><td class="bx-season">' + seasonRate(b.seasonSlg) + '</td></tr>';
        }).join('') + '<tr class="totals-row"><th scope="row">Team</th>' + espnCells(box.team, ESPN_BAT_HEAD) + '<td class="bx-season"></td><td class="bx-season"></td><td class="bx-season"></td></tr>';
        return '<section class="player-team-box boxteam bx-espn" data-side="' + side + '"' + boxTeamAttrs(team) + '><div class="team-box-header">' + logoMarkup(team, 'bx-team-logo') +
            '<div class="team-box-label">' + escapeHtml(team.name) + ' Hitting</div>' + lineupStatusChip(players) +
            '<span class="bxscore' + (one.winner === side ? ' lead' : '') + '">' + escapeHtml(String(one[side])) + '</span></div>' +
            '<div class="player-table-wrap"><table class="player-box-table bx-bat-table bx-espn-table">' +
            espnHead('Hitters', ESPN_BAT_HEAD, [['AVG', 'Season batting average'], ['OBP', 'Season on base percentage'], ['SLG', 'Season slugging percentage']]) +
            '<tbody>' + rows + '</tbody></table></div>' +
            (players.rosterSource ? '<p class="player-source-note bx-src">Lineup source: ' + escapeHtml(players.rosterSource) + '.</p>' : '') +
            (subs.list.length ? '<div class="bx-subnotes">' + subs.list.map(function (t) { return '<div>' + escapeHtml(t) + '</div>'; }).join('') + '</div>' : '') +
            noteBlock('Batting', notes[side].batting) + noteBlock('Baserunning', notes[side].running) + noteBlock('Fielding', notes[side].fielding) + '</section>';
    }
    function espnPitching(result, side, lines, dec) {
        var team = result[side], box = lines[side];
        var rows = box.pitchers.map(function (p) {
            var d = dec[p.name];
            return '<tr><th scope="row"><span class="bx-pname">' + escapeHtml(p.name) + '</span>' + (d ? ' <span class="bx-dec">(' + d + ')</span>' : '') + '</th>' +
                espnCells(p, ESPN_PIT_HEAD) + '<td>' + (p.pitches != null ? p.pitches + '-' + (p.strikes || 0) : '') + '</td><td class="bx-season">' + seasonEra(p.seasonEra) + '</td></tr>';
        }).join('') + '<tr class="totals-row"><th scope="row">Team</th>' + espnCells(box.staff, ESPN_PIT_HEAD) + '<td>' + box.staff.pitches + '-' + box.staff.strikes + '</td><td class="bx-season"></td></tr>';
        return '<section class="player-team-box boxteam bx-arms bx-espn" data-side="' + side + '"' + boxTeamAttrs(team) + '><div class="team-box-header">' + logoMarkup(team, 'bx-team-logo') +
            '<div class="team-box-label">' + escapeHtml(team.name) + ' Pitching</div></div>' +
            '<div class="player-table-wrap"><table class="player-box-table bx-pit-table bx-espn-table">' +
            espnHead('Pitchers', ESPN_PIT_HEAD, [['PC-ST', 'Pitches and strikes', false], ['ERA', 'Season earned run average']]) +
            '<tbody>' + rows + '</tbody></table></div></section>';
    }
    // Below the box: what the model expects over many games, kept apart from the one game above.
    function modelProjectionBlock(result, one) {
        var X = { away: result.away, home: result.home }, avg = result.averages;
        function teamRow(side) {
            var t = avg && avg[side] && avg[side].team || {};
            function f(k) { return t[k] != null && isFinite(Number(t[k])) ? Number(t[k]).toFixed(1) : ''; }
            return '<tr><th scope="row"><span class="bx-tn">' + escapeHtml(X[side].name) + '</span><span class="bx-ta">' + escapeHtml(X[side].abbreviation || X[side].abbr || X[side].name) + '</span></th><td>' + one.win[side] + '%</td><td>' + fairMoneyline(one.win[side]) + '</td>' +
                '<td>' + Number(result[side + 'Runs']).toFixed(1) + '</td><td>' + f('h') + '</td><td>' + f('hr') + '</td><td>' + f('bb') + '</td><td>' + f('so') + '</td></tr>';
        }
        return '<section class="bx-model"><div class="bx-nh">' + escapeHtml(averageLabel(result)) + '</div>' +
            '<div class="bx-model-kpis"><div><span>Model spread</span><b>' + escapeHtml(one.spread) + '</b></div><div><span>Projected total</span><b>' + escapeHtml(String(one.total)) + '</b></div></div>' +
            '<div class="player-table-wrap"><table class="player-box-table bx-model-table"><thead><tr><th>Team</th><th title="Win probability">Win</th><th title="Fair moneyline from the win probability">ML</th>' +
            '<th title="Average runs">R</th><th title="Average hits">H</th><th title="Average home runs">HR</th><th title="Average walks">BB</th><th title="Average strikeouts">K</th></tr></thead>' +
            '<tbody>' + teamRow('away') + teamRow('home') + '</tbody></table></div>' +
            '<div class="bx-model-src">These are averages. The box score above is one simulated game. Historical: season AVG, OBP, SLG and ERA in the tables.</div></section>';
    }
    // MLB_PROPS_20261226: player chances counted from the simulated games. Saved results
    // from before this table have no counts and show nothing here.
    function propChances(result) {
        var avg = result && result.averages, sides = ['away', 'home'];
        if (!avg || !sides.some(function (s) { return avg[s] && avg[s].batters && avg[s].batters.some(function (b) { return b.dist; }); })) return '';
        function pct(row, key, need) {
            var v = distAtLeast(row, key, need);
            return '<td>' + (v === null ? '' : v > 0 && v < 0.005 ? '&lt;1%' : Math.round(v * 100) + '%') + '</td>';
        }
        function num(v) { return '<td>' + (v != null && isFinite(Number(v)) ? Number(v).toFixed(1) : '') + '</td>'; }
        function head(cells) { return '<thead><tr>' + cells.map(function (c) { return '<th' + (c[1] ? ' title="' + c[1] + '"' : '') + '>' + c[0] + '</th>'; }).join('') + '</tr></thead>'; }
        // The two starters sit side by side, one line per number, so the table fits a phone without swiping.
        var arms = sides.map(function (s) { var p = avg[s] && avg[s].pitchers && avg[s].pitchers[0]; return p && p.dist ? p : null; }).filter(Boolean);
        var lines = [['Avg strikeouts', 'so'], ['5+ strikeouts', 'so', 5], ['6+ strikeouts', 'so', 6], ['7+ strikeouts', 'so', 7], ['Avg outs', 'outs'], ['18+ outs', 'outs', 18], ['Avg earned runs', 'er'], ['3+ earned runs', 'er', 3]];
        var pit = arms.length ? lines.map(function (l) {
            return '<tr' + (l[2] ? '' : ' class="bx-avg"') + '><th scope="row">' + l[0] + '</th>' + arms.map(function (p) { return l[2] ? pct(p, l[1], l[2]) : num(p[l[1]]); }).join('') + '</tr>';
        }).join('') : '';
        var bat = sides.map(function (s) {
            var rows = (avg[s] && avg[s].batters || []).filter(function (b) { return b.dist; }).map(function (b) {
                var n = String(b.playerName || b.name || '');
                return '<tr><th scope="row" title="' + escapeHtml(n) + '">' + escapeHtml(n.replace(/^(\S)\S*\s+/, '$1. ')) + '</th>' + pct(b, 'h', 1) + pct(b, 'h', 2) + pct(b, 'tb', 2) + pct(b, 'hr', 1) + pct(b, 'rbi', 1) + pct(b, 'r', 1) + '</tr>';
            }).join('');
            return rows ? '<div class="player-table-wrap"><table class="player-box-table bx-model-table bx-prop-table">' +
                head([[escapeHtml(result[s].abbreviation || result[s].name)], ['1+ H', 'At least one hit'], ['2+ H', 'At least two hits'], ['2+ TB', 'At least two total bases'], ['HR', 'Hits a home run'], ['RBI', 'At least one run batted in'], ['Run', 'Scores at least one run']]) +
                '<tbody>' + rows + '</tbody></table></div>' : '';
        }).join('');
        return '<section class="bx-model bx-props" data-prop-chances><div class="bx-nh">Player chances (simulated)</div>' +
            '<div class="bx-prop-grid">' + (pit ? '<div class="player-table-wrap"><table class="player-box-table bx-model-table bx-prop-table bx-prop-arms">' +
                head([['Starters']].concat(arms.map(function (p) { var n = String(p.name || ''); return [escapeHtml(n.replace(/^\S+\s+/, '')), escapeHtml(n)]; }))) +
                '<tbody>' + pit + '</tbody></table></div>' : '') + bat + '</div>' +
            '<div class="bx-model-src">Each percent is how often it happened across all the simulated games for this matchup. 6+ strikeouts is the same as over 5.5. No sportsbook numbers are used.</div></section>';
    }
    function renderPlayedBox(result, one, lines) {
        var notes = playedNotes(result, lines), dec = playedDecisions(result.boxScore), game = playedGame(result);
        return '<div class="bx-lede">One simulated game, played pitch by pitch. Every run plays a new one. Not official MLB stats.</div>' +
            espnHitting(result, 'away', lines, game, notes) + espnHitting(result, 'home', lines, game, notes) +
            espnPitching(result, 'away', lines, dec) + espnPitching(result, 'home', lines, dec) +
            '<section class="bx-gamenotes">' + noteBlock('Pitching', notes.pitching) + '</section>' +
            modelProjectionBlock(result, one) + propChances(result) + reconciliationPanel(result);
    }
    // Development diagnostic: shows the reconciliation result between the folded
    // event log and the engine accumulators. Hidden unless ?simdiag=1 is present,
    // so production output is unchanged, but a mismatch is never silent.
    function reconciliationPanel(result) {
        var showDiag = typeof location !== 'undefined' && /(?:^|[?&])simdiag=1(?:&|$)/.test(String(location.search || ''));
        var rec = result && result.boxScore && result.boxScore.reconciliation;
        if (!rec) return '';
        if (!rec.clean && typeof console !== 'undefined' && console.error) {
            console.error('[mlb-simulator] BOX SCORE RECONCILIATION FAILED', rec.issues);
        }
        if (!showDiag) return '';
        var log = result.boxScore.eventLog;
        return '<section class="sim-diagnostic"><h4>Internal diagnostic (development mode)</h4>' +
            '<p>Event log: ' + (log ? log.events.length : 0) + ' events, ' +
            (log ? log.events.filter(function (e) { return e.eventType === 'PA'; }).length : 0) + ' plate appearances.</p>' +
            '<p>Reconciliation: <strong>' + (rec.clean ? 'CLEAN — every folded total matches the engine' : 'FAILED') + '</strong></p>' +
            (rec.clean ? '' : '<ul>' + rec.issues.map(function (i) { return '<li>' + escapeHtml(i) + '</li>'; }).join('') + '</ul>') +
            '</section>';
    }
    function renderPlayerBoxScore(result) {
        var panel = byId('playerBoxScorePanel');
        var content = byId('playerBoxScoreContent');
        if (!panel || !content) return;
        if (!result || !result.boxScore || !result.boxScore.players) {
            panel.setAttribute('data-player-box-state', 'empty');
            content.innerHTML = '<div class="sim-empty">Run a simulation to see projected batter and pitcher lines.</div>';
            return;
        }
        panel.setAttribute('data-player-box-state', 'projected');
        // A result saved without player averages shows no player tables.
        panel.hidden = !result.averages;
        if (!result.averages) { content.innerHTML = ''; return; }
        var one = onePrediction(result), lines = projectedBox(result, one);
        if (lines.away.played) { content.innerHTML = renderPlayedBox(result, one, lines); return; }
        var batting = battingTableSection(result, 'away', lines, one) + battingTableSection(result, 'home', lines, one);
        content.innerHTML = '<p class="player-source-note box-score-disclaimer">Projected player lines from TrustMyRecord, matched to the projected score. Not official MLB stats.</p>' +
            (batting ? '<h4>Batting</h4>' + batting : '') +
            '<h4>Pitching</h4>' + pitchingTableSection(result, 'away', lines) + pitchingTableSection(result, 'home', lines) +
            propChances(result) + reconciliationPanel(result);
    }
    // TOP_SCOREBOARD_20260603: the projected score at the top of the result card.
    function renderTopScoreboard(result) {
        var wrap = byId('topScoreboard');
        if (!wrap) return;
        if (!result || !result.boxScore) {
            wrap.setAttribute('data-state', 'empty');
            wrap.innerHTML = '';
            return;
        }
        var one = onePrediction(result), avg = result.averages && projectedBox(result, one), game = playedGame(result) || one;
        var errors = avg && avg.away.team.e != null && avg.home.team.e != null;
        function sbRow(side) {
            var team = result[side];
            return '<tr class="sb-row' + (game.winner === side ? ' sb-winner' : '') + '">' +
                '<th scope="row" class="sb-team">' + logoMarkup(team, 'sb-logo') + '<span class="sb-team-text"><strong>' + escapeHtml(team.abbreviation) + '</strong><span>' + escapeHtml(team.name) + '</span></span></th>' +
                '<td class="sb-total sb-runs">' + game[side] + '</td>' +
                (avg ? '<td class="sb-total">' + boxText(avg[side].team, 'h') + '</td>' : '') +
                (errors ? '<td class="sb-total">' + boxText(avg[side].team, 'e') + '</td>' : '') + '</tr>';
        }
        wrap.setAttribute('data-state', 'final');
        wrap.innerHTML = '<div class="sb-topline">' +
            '<span class="sb-final-tag">' + (game.played ? 'Simulated final' : 'Projected score') + '</span>' +
            '<span class="sb-final-score">' + escapeHtml(scoreText(result, game, ', ')) + '</span></div>' +
            '<div class="sb-scroll"><table class="sb-table sb-projected" aria-label="' + (game.played ? 'Simulated final' : 'Projected score') + '">' +
            '<thead><tr><th class="sb-team-head">Team</th><th class="sb-total sb-runs-head" title="Runs">R</th>' +
            (avg ? '<th class="sb-total" title="Hits">H</th>' : '') +
            (errors ? '<th class="sb-total" title="Errors">E</th>' : '') +
            '</tr></thead>' +
            '<tbody>' + sbRow('away') + sbRow('home') + '</tbody></table></div>' +
            '<p class="sb-avg-label">' + escapeHtml(averageLabel(result)) + '</p><dl class="sb-prediction"><div><dt>Model favorite</dt><dd>' + escapeHtml(winnerText(result, one)) + '</dd></div>' +
            '<div><dt>Model spread</dt><dd>' + escapeHtml(one.spread) + '</dd></div>' +
            '<div><dt>Projected total</dt><dd>' + one.total + '</dd></div></dl>';
    }
    // HEADSHOTS_20261001: probable/selected starters with photos on the matchup card.
    function starterDuelHtml(result) {
        if (!result || !result.awayPitcher || !result.homePitcher) return '';
        function one(team, p, cls) {
            var tag = p.confirmed ? 'Probable starter (MLB)' : (p.verified ? 'Selected starter' : 'Modeled starter');
            var era = p.era != null && p.eraVerified !== false ? 'ERA ' + Number(p.era).toFixed(2) : '';
            return '<div class="sp-duel-side ' + cls + '">' + headshotHtml(p.mlbId, p.name, 48, 'sp-duel-hs') +
                '<div class="sp-duel-text"><small>' + escapeHtml(team.abbreviation) + ' \u00b7 ' + escapeHtml(tag) + '</small><strong>' + escapeHtml(p.name) + '</strong>' +
                (era ? '<span>' + escapeHtml(era) + '</span>' : '') + '</div></div>';
        }
        return '<div class="sp-duel" aria-label="Starting pitchers">' + one(result.away, result.awayPitcher, 'away') + '<span class="sp-duel-vs">vs</span>' + one(result.home, result.homePitcher, 'home') + '</div>';
    }
    function renderBoxScoreMatchupCard(result) {
        var card = byId('boxScoreMatchupCard');
        if (!card) return;
        if (!result || !result.boxScore) {
            card.setAttribute('data-state', 'empty');
            card.innerHTML = '';
            return;
        }
        var one = onePrediction(result), game = playedGame(result) || one;
        card.setAttribute('data-state', 'final');
        function teamCard(side) {
            var team = result[side], won = game.winner === side;
            return '<div class="box-score-team-card ' + side + (won ? ' winner' : '') + '">' +
                logoMarkup(team, 'scoreboard-logo') +
                '<div><strong>' + escapeHtml(team.abbreviation) + (won ? ' <span class="bx-win-dot" title="Winner of this game">▸</span>' : '') + '</strong>' +
                '<span>' + escapeHtml(team.name) + '</span>' +
                '<small>' + one.win[side] + '% to win</small></div></div>';
        }
        card.innerHTML = '<div class="box-score-matchup-main">' + teamCard('away') +
            '<div class="box-score-final"><span class="bsf-score"><strong>' + game.away + '</strong><em>-</em><strong>' + game.home + '</strong></span><span class="bsf-final">· ' + (game.played ? 'SIMULATED' : 'PROJECTED') + '</span></div>' +
            teamCard('home') + '</div>' +
            starterDuelHtml(result) +
            '<p class="box-score-honesty">' + (game.played ? 'One simulated game' : 'Projected score') + ', not official MLB stats.</p>';
    }
    function boxScoreText(result) {
        if (!result || !result.boxScore) return '';
        var one = onePrediction(result), avg = result.averages && projectedBox(result, one), game = playedGame(result);
        var lines = [];
        lines.push('TrustMyRecord MLB Simulator Box Score');
        lines.push('Generated: ' + new Date().toISOString());
        lines.push(result.away.name + ' at ' + result.home.name);
        lines.push('Mode: ' + result.simulationMode + ' / Data: ' + result.dataMode);
        if (game) lines.push('Simulated final: ' + result.away.name + ' ' + game.away + ', ' + result.home.name + ' ' + game.home + (game.innings > 9 ? ' (' + game.innings + ' innings)' : ''));
        lines.push(averageLabel(result) + ': ' + result.away.name + ' ' + one.away + ', ' + result.home.name + ' ' + one.home);
        lines.push('Model favorite: ' + (one.winner ? result[one.winner].name : 'Even'));
        lines.push('Win probability: ' + result.away.name + ' ' + one.win.away + '% / ' + result.home.name + ' ' + one.win.home + '%');
        lines.push('Model spread: ' + one.spread);
        lines.push('Projected total: ' + one.total);
        if (result.awayPitcher && result.homePitcher) lines.push('Starting Pitchers: ' + result.away.name + ': ' + result.awayPitcher.name + ' | ' + result.home.name + ': ' + result.homePitcher.name);
        if (avg && avg.away.played) {
            lines.push('');
            lines.push('Line score: ' + avg.away.innings.map(function (v, i) { return i + 1; }).join(' ') + ', R H E');
            ['away', 'home'].forEach(function (side) {
                lines.push(result[side].abbreviation + ': ' + avg[side].innings.join(' ') + ', ' + avg[side].team.r + ' ' + avg[side].team.h + ' ' + avg[side].team.e);
            });
        }
        if (avg) ['away', 'home'].forEach(function (side) {
            function row(name, r, head) {
                lines.push([name].concat(head.map(function (c) { return boxText(r, c[0]); })).join(', '));
            }
            function heads(first, head) { lines.push([first].concat(head.map(function (c) { return c[1]; })).join(', ')); }
            lines.push('');
            lines.push(result[side].name + (avg[side].played ? ' box score' : ' projected lines'));
            heads('Batter', BOX_BAT_HEAD);
            avg[side].batters.forEach(function (r) { row(r.name, r, BOX_BAT_HEAD); });
            row('Team', avg[side].team, BOX_BAT_HEAD);
            heads('Pitcher', BOX_PIT_HEAD);
            avg[side].pitchers.forEach(function (r) { row(r.name, r, BOX_PIT_HEAD); });
            row('Team', avg[side].staff, BOX_PIT_HEAD);
        });
        if (avg && avg.away.played) {
            var notes = playedNotes(result, avg);
            ['away', 'home'].forEach(function (side) {
                lines.push('');
                lines.push(result[side].name + ' notes');
                notes[side].batting.concat(notes[side].running, notes[side].fielding).forEach(function (n) { lines.push(n[0] + ': ' + n[1]); });
            });
            lines.push('');
            lines.push('Pitching notes');
            notes.pitching.forEach(function (n) { lines.push(n[0] + ': ' + n[1]); });
        }
        lines.push('');
        lines.push('Matchup notes: ' + explanationText(result));
        lines.push('Projection notice: Simulation-based estimate, not sportsbook odds or a guaranteed result.');
        return lines.join('\n');
    }
    function boxScoreFilename(result) {
        var away = slugify(result.away.name);
        var home = slugify(result.home.name);
        var stamp = new Date().toISOString().slice(0, 10);
        return 'trustmyrecord-mlb-simulator-box-score-' + away + '-vs-' + home + '-' + stamp + '.txt';
    }
    function setExportButtons(enabled) {
        var copy = byId('copyBoxScoreButton');
        var save = byId('saveBoxScoreButton');
        var view = byId('viewBoxScoreLink');
        var viewControl = byId('viewBoxScoreControl');
        if (copy) copy.disabled = !enabled;
        if (save) save.disabled = !enabled;
        if (view) {
            view.setAttribute('aria-disabled', enabled ? 'false' : 'true');
            view.textContent = 'View Box Score';
        }
        if (viewControl) {
            viewControl.setAttribute('aria-disabled', enabled ? 'false' : 'true');
            viewControl.textContent = 'View Box Score';
        }
    }
    function renderBoxScore(result) {
        var panel = byId('boxScorePanel');
        var title = byId('boxScoreTitle');
        var body = byId('boxScoreBody');
        var summary = byId('boxScoreSummary');
        var headRow = byId('boxScoreHeadRow');
        if (!panel || !title || !body) return;
        var avg = result && result.averages;
        var cols = !result || avg ? [['r', 'R'], ['h', 'H'], ['hr', 'HR'], ['bb', 'BB'], ['so', 'SO']] : [['r', 'R']];
        if (headRow) headRow.innerHTML = '<th>Team</th>' + cols.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('');
        if (!result || !result.boxScore) {
            panel.setAttribute('data-box-score-state', 'empty');
            title.textContent = 'Run a simulation to generate a projected box score.';
            body.innerHTML = '<tr><td colspan="6">Run a simulation to generate a projected box score.</td></tr>';
            if (summary) summary.textContent = 'Run a simulation to generate a projected box score.';
            setExportButtons(false);
            renderTopScoreboard(null);
            renderBoxScoreMatchupCard(null);
            renderPlayerBoxScore(null);
            return;
        }
        var one = onePrediction(result);
        var game = playedGame(result) || one;
        if (avg) avg = projectedBox(result, one);
        panel.setAttribute('data-box-score-state', 'projected');
        renderTopScoreboard(result);
        renderBoxScoreMatchupCard(result);
        title.textContent = result.away.name + ' at ' + result.home.name + (game.played ? ' / Simulated final ' : ' / Projected score ') + scoreText(result, game, ', ');
        body.innerHTML = ['away', 'home'].map(function (side) {
            return '<tr' + (game.winner === side ? ' class="winner-row"' : '') + '><th scope="row"><span class="line-score-team">' + logoMarkup(result[side], 'line-score-logo') + '<span class="ls-abbr">' + escapeHtml(result[side].abbreviation) + '</span></span></th>' +
                cols.map(function (c) { return c[0] === 'r' ? '<td class="total-runs">' + game[side] + '</td>' : '<td>' + boxText(avg[side].team, c[0]) + '</td>'; }).join('') + '</tr>';
        }).join('');
        if (summary) summary.innerHTML = '<strong>' + escapeHtml(averageLabel(result)) + ': ' + escapeHtml(winnerText(result, one)) + '</strong><span>Model spread: ' + escapeHtml(one.spread) + '</span><span>Projected total: ' + one.total + '</span>';
        renderPlayerBoxScore(result);
        setExportButtons(true);
    }

    // MODEL_VS_MARKET_20260623: read-only comparison of the simulator's win % to the
    // no-vig market-implied win %. Research context only; explicitly NOT a betting edge.
    function renderModelVsMarket(result) {
        var el = byId('modelVsMarket');
        if (!el) return;
        if (!result || !result.marketWin) {
            el.setAttribute('data-mvm-state', 'empty');
            el.innerHTML = '';
            return;
        }
        var m = result.marketWin;
        function pct(x) { return Math.round(x * 100) + '%'; }
        function diff(model, market) { var d = (model - market) * 100; return (d >= 0 ? '+' : '') + d.toFixed(1); }
        var one = onePrediction(result);
        function row(name, model, market, shown) {
            return '<tr><th scope="row">' + escapeHtml(name) + '</th><td>' + shown + '%' + '</td><td>' + pct(market) + '</td><td>' + diff(model, market) + '</td></tr>';
        }
        el.setAttribute('data-mvm-state', 'shown');
        el.innerHTML = '<div class="mvm-head">Model vs Market <span class="mvm-note">research context — not a betting edge</span></div>' +
            '<table class="mvm-table"><thead><tr><th>Team</th><th>Model</th><th>Market</th><th>Diff (pts)</th></tr></thead><tbody>' +
            row(result.away.abbreviation, result.awayWin, m.awayPct, one.win.away) +
            row(result.home.abbreviation, result.homeWin, m.homePct, one.win.home) +
            '</tbody></table>' +
            '<div class="mvm-foot">' + escapeHtml(m.book) + ' no-vig moneyline snapshot. Simulation estimate only; no wager is implied or recommended.</div>';
    }

    function isPitcherPosition(pos) {
        return /^(P|SP|RP|CP)$|Relief|Pitcher/i.test(String(pos || ''));
    }
    function handLabel(mlbId) {
        var h = pitchHandOf(mlbId);
        return h === 'L' ? 'LHP' : h === 'R' ? 'RHP' : 'P';
    }
    function bullpenPitcherInfo(p, probableNorm) {
        var stat = p.mlbId ? cachedPlayerStat(p.mlbId, 'pitching') : null;
        var gs = stat ? Number(stat.gamesStarted || 0) : 0;
        var g = stat ? Number(stat.gamesPitched || stat.gamesPlayed || 0) : 0;
        var era = stat && stat.era != null && stat.era !== '-.--' ? Number(stat.era) : null;
        var sv = stat ? Number(stat.saves || 0) : 0;
        var rec = stat ? (Number(stat.wins || 0) + '-' + Number(stat.losses || 0)) : null;
        var isProbable = probableNorm && normalizeName(p.name) === probableNorm;
        // Role is INFERRED from games started (the active-roster feed has no role data).
        var role = isProbable || (stat && gs >= 3 && (g === 0 || gs / g >= 0.5)) ? 'rotation' : 'bullpen';
        return { name: p.name, hand: handLabel(p.mlbId), gs: gs, g: g, era: era, sv: sv, rec: rec, role: role, hasStat: !!stat, isProbable: isProbable };
    }
    function bullpenEraClass(era) {
        if (!Number.isFinite(era)) return 'era-na';
        if (era < 3) return 'era-good';
        if (era < 4.5) return 'era-mid';
        return 'era-high';
    }
    function bullpenRowHtml(i) {
        var era = Number.isFinite(i.era) ? i.era.toFixed(2) : '-';
        var games = i.g > 0 ? (i.gs > 0 ? i.g + '/' + i.gs : String(i.g)) : '-';
        return '<li class="bp-row">'
            + '<span class="bp-name" title="' + escapeAttr(i.name) + '">' + escapeHtml(i.name) + (i.hasStat ? '' : '<span class="bp-nostat">No 2026 stats loaded</span>') + '</span>'
            + '<span class="bp-hand">' + escapeHtml(i.hand) + '</span>'
            + '<span class="bp-num ' + bullpenEraClass(i.era) + '">' + era + '</span>'
            + '<span class="bp-num">' + (i.rec ? escapeHtml(i.rec) : '-') + '</span>'
            + '<span class="bp-num">' + (i.sv > 0 ? i.sv : '-') + '</span>'
            + '<span class="bp-num">' + games + '</span>'
            + '</li>';
    }
    function bullpenColsHtml() {
        return '<li class="bp-row bp-cols" aria-hidden="true"><span>Player</span><span>Thr</span><span>ERA</span><span>W-L</span><span>SV</span><span>G/GS</span></li>';
    }
    function bullpenSubhead(label, count, tip) {
        return '<div class="bullpen-subhead">' + label
            + (count != null ? ' <span class="bp-count">' + escapeHtml(String(count)) + '</span>' : '')
            + ' <span class="bp-info" title="' + escapeAttr(tip) + '">i</span></div>';
    }
    function renderBullpenForTeam(team) {
        var colors = teamColors(team);
        var head = '<div class="bullpen-team" style="--bp-accent:' + escapeAttr(colors[0]) + ';">'
            + '<div class="bullpen-team-head">' + logoMarkup(team, 'bullpen-logo')
            + '<h3>' + escapeHtml(team ? team.name : 'Team') + '</h3></div>'
            + '<div class="bullpen-team-body">';
        var close = '</div></div>';
        if (!team || team.era !== 'current') {
            return head + '<div class="sim-empty">Active bullpen is shown for current MLB teams only. Classic/historical teams use rating profiles, not live rosters.</div>' + close;
        }
        var stored = state.liveContext.teamRosters && state.liveContext.teamRosters[team.abbreviation];
        var roster = validatedRosterForTeam(team, stored);
        if (!roster || !Array.isArray(roster.players)) {
            return head + '<div class="sim-empty">Active bullpen unavailable: the live MLB active-roster feed did not load for ' + escapeHtml(team.abbreviation) + '. No names are shown rather than display stale data.</div>' + close;
        }
        var seen = {}, pitchers = [];
        roster.players.filter(function (p) { return isPitcherPosition(p.position); }).forEach(function (p) {
            var k = normalizeName(p.name);
            if (!k || seen[k]) return; // no duplicates
            seen[k] = true; pitchers.push(p);
        });
        var probable = stored && stored.todayProbableStarter;
        var probableNorm = probable && probable.name ? normalizeName(probable.name) : null;
        var infos = pitchers.map(function (p) { return bullpenPitcherInfo(p, probableNorm); });
        var rotation = infos.filter(function (i) { return i.role === 'rotation'; }).sort(function (a, b) {
            if (a.isProbable !== b.isProbable) return a.isProbable ? -1 : 1;
            return (b.gs || 0) - (a.gs || 0);
        });
        var pen = infos.filter(function (i) { return i.role === 'bullpen'; }).sort(function (a, b) {
            var ae = Number.isFinite(a.era) ? a.era : 99, be = Number.isFinite(b.era) ? b.era : 99;
            return ae - be;
        });
        var html = head;
        // Probable / projected starter (featured)
        if (probable && probable.name) {
            var probInfo = infos.filter(function (i) { return i.isProbable; })[0];
            var chips = '';
            if (probInfo && probInfo.hasStat) {
                chips = '<div class="bp-starter-stats">'
                    + '<div class="bp-stat"><b class="' + bullpenEraClass(probInfo.era) + '">' + (Number.isFinite(probInfo.era) ? probInfo.era.toFixed(2) : '-') + '</b><span>ERA</span></div>'
                    + '<div class="bp-stat"><b>' + escapeHtml(probInfo.rec || '-') + '</b><span>Record</span></div>'
                    + '<div class="bp-stat"><b>' + probInfo.gs + '</b><span>Starts</span></div>'
                    + '<div class="bp-stat"><b>' + probInfo.g + '</b><span>Games</span></div>'
                    + (probInfo.sv > 0 ? '<div class="bp-stat"><b>' + probInfo.sv + '</b><span>Saves</span></div>' : '')
                    + '</div>';
            } else if (probInfo) {
                chips = '<div class="bullpen-meta" style="margin-top:8px;">No 2026 stats loaded</div>';
            }
            html += '<div class="bullpen-starter">'
                + '<div class="bp-starter-top"><span class="bullpen-tag bullpen-tag-confirmed" title="Today&#39;s probable starter from the official MLB schedule">Probable Starter</span>'
                + (probInfo ? '<span class="bullpen-hand">' + escapeHtml(probInfo.hand) + '</span>' : '')
                + '</div>'
                + '<div class="bp-starter-name">' + escapeHtml(probable.name) + '</div>'
                + chips + '</div>';
        } else {
            html += '<div class="bullpen-starter">'
                + '<div class="bp-starter-top"><span class="bullpen-tag bullpen-tag-projected">Starter Not Posted</span></div>'
                + '<div class="bullpen-meta" style="margin-top:8px;">Today&#39;s starter is not yet listed on the MLB schedule.</div></div>';
        }
        // Other rotation arms (roles inferred; disclosed in subhead tooltip + section header)
        var otherRotation = rotation.filter(function (i) { return !i.isProbable; });
        if (otherRotation.length) {
            html += bullpenSubhead('Rotation Depth', otherRotation.length, 'Rotation roles are inferred from games started this season, not official role data. The active-roster feed publishes no roles.');
            html += '<ul class="bullpen-list">' + bullpenColsHtml();
            otherRotation.forEach(function (i) { html += bullpenRowHtml(i); });
            html += '</ul>';
        }
        // Active bullpen
        html += bullpenSubhead('Available Bullpen', pen.length + ' arm' + (pen.length === 1 ? '' : 's'), 'Relief roles are inferred; the roster feed has no closer or setup data.');
        if (!pen.length) {
            html += '<div class="sim-empty">No relief arms classified from the current roster + loaded stats.</div>';
        } else {
            html += '<ul class="bullpen-list">' + bullpenColsHtml();
            pen.forEach(function (i) { html += bullpenRowHtml(i); });
            html += '</ul>';
        }
        html += '<div class="bullpen-foot">'
            + '<span class="bp-chip"><span class="bp-dot"></span>Live roster data</span>'
            + '<span class="bp-chip" title="Verified active roster players">' + roster.players.length + ' Active Players</span>'
            + '<span class="bp-chip">' + pitchers.length + ' Pitchers</span>'
            + (stored && stored.fetchedAt ? '<span class="bp-chip">Updated ' + escapeHtml(new Date(stored.fetchedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) + '</span>' : '')
            + '</div>';
        return html + close;
    }
    function renderBullpenPanels(result) {
        var panel = byId('bullpenPanel');
        var content = byId('bullpenContent');
        if (!panel || !content) return;
        if (!result || !result.away || !result.home) {
            panel.setAttribute('data-bullpen-state', 'empty');
            content.innerHTML = '<div class="sim-empty">Run a simulation to load each team’s active bullpen.</div>';
            return;
        }
        panel.setAttribute('data-bullpen-state', 'ready');
        content.innerHTML = '<div class="bullpen-grid">'
            + renderBullpenForTeam(result.away) + renderBullpenForTeam(result.home) + '</div>';
    }
    function renderResult(result) {
        if (!result) {
            var shell = byId('projectionShell');
            if (shell) shell.setAttribute('data-projection-state', 'not-connected');
            var emptyState = byId('projectionEmptyState');
            if (emptyState) emptyState.setAttribute('data-empty-state', 'ready');
            var probabilityLab = byId('probabilityLab');
            if (probabilityLab) probabilityLab.setAttribute('data-probability-state', 'empty');
            setText('projectedScoreValue', 'Run simulation');
            setText('winProbabilityValue', 'Select teams');
            setText('expectedRunsValue', 'Choose starters');
            setText('totalRangeValue', 'Run to calculate');
            setText('runEnvironmentValue', 'Run to calculate');
            setText('simulationConfidenceValue', 'Run to calculate');
            setText('eraAdjustmentValue', 'Run to calculate');
            setText('simulationModeValue', 'Ready to run');
            setText('dataModeValue', dataModeLabel());
            renderDataModeChip(null);
            renderModelVsMarket(null);
            setText('awayProbabilityLabel', 'Team A');
            setText('homeProbabilityLabel', 'Team B');
            setText('awayProbabilityValue', '--');
            setText('homeProbabilityValue', '--');
            setText('winnerBadge', 'Run a simulation');
            setText('awayScoreLabel', 'Team A');
            setText('homeScoreLabel', 'Team B');
            setText('awayScoreBig', '--');
            setText('homeScoreBig', '--');
            setText('awayExpectedTile', 'Starter selected above');
            setText('homeExpectedTile', 'Starter selected above');
            setText('keyExplanationValue', 'Select two teams, choose starting pitchers, then run the simulator to see the projected score, predicted winner, win probability, model spread, projected total and projected box score.');
            var emptyCard = byId('resultCard');
            if (emptyCard) emptyCard.setAttribute('data-result-state', 'empty');
            setText('projectionNotice', 'Simulation-based estimate mode is ready. Select two teams and click Run Simulation.');
            renderComparison(null);
            renderInputStatus(null);
            renderNotes(null);
            renderBoxScore(null);
            renderBullpenPanels(null);
            state.postseasonResult = null;
            renderPostseasonPanel(null);
            return;
        }
        var shellProjected = byId('projectionShell');
        if (shellProjected) shellProjected.setAttribute('data-projection-state', 'projected');
        var emptyProjected = byId('projectionEmptyState');
        if (emptyProjected) emptyProjected.setAttribute('data-empty-state', 'hidden');
        var probabilityProjected = byId('probabilityLab');
        if (probabilityProjected) probabilityProjected.setAttribute('data-probability-state', 'projected');
        var resultCard = byId('resultCard');
        if (resultCard) resultCard.setAttribute('data-result-state', 'projected');
        var one = onePrediction(result);
        setText('winnerBadge', 'Model favorite: ' + winnerText(result, one));
        setText('awayScoreLabel', result.away.name);
        setText('homeScoreLabel', result.home.name);
        var game = playedGame(result) || one;
        setText('awayScoreBig', game.away);
        setText('homeScoreBig', game.home);
        setText('awayExpectedTile', one.win.away + '% win probability');
        setText('homeExpectedTile', one.win.home + '% win probability');
        setText('keyExplanationValue', explanationText(result));
        setText('projectedScoreValue', scoreText(result, one, ' / '));
        setText('winProbabilityValue', one.winner ? result[one.winner].abbreviation + ' ' + one.win[one.winner] + '%' : 'Even');
        setText('expectedRunsValue', one.spread);
        setText('totalRangeValue', one.total);
        setText('runEnvironmentValue', result.runEnvironment);
        setText('simulationConfidenceValue', result.confidenceBand);
        setText('eraAdjustmentValue', result.eraAdjustment);
        setText('simulationModeValue', result.simulationMode);
        setText('modelInputModeValue', result.modelInputMode || 'Pure TMR simulation');
        renderMarketModeNote(result.marketInfluence);
        setText('dataModeValue', result.dataMode);
        renderDataModeChip(result);
        renderModelVsMarket(result);
        setText('awayProbabilityLabel', result.away.name);
        setText('homeProbabilityLabel', result.home.name);
        setText('awayProbabilityValue', one.win.away + '%');
        setText('homeProbabilityValue', one.win.home + '%');
        var awayBar = byId('awayProbabilityBar');
        var homeBar = byId('homeProbabilityBar');
        if (awayBar) awayBar.style.width = clamp(one.win.away, 2, 98) + '%';
        if (homeBar) homeBar.style.width = clamp(one.win.home, 2, 98) + '%';
        setText('projectionNotice', result.dataSourcesUsed.length ? 'Verified live inputs are included where listed. No SportsDataIO data, betting edge, or official record is created.' : 'Simulation-based estimate, not sportsbook odds or provider projection. No SportsDataIO data, betting edge, or official record is created.');
        renderComparison(result);
        renderInputStatus(result);
        renderNotes(result);
        renderBoxScore(result);
        renderBullpenPanels(result);
        // POSTSEASON_MODE_20261001 + SHARE_RESULT_20261001: additive panels.
        try {
            state.postseasonResult = null;
            renderPostseasonPanel(result, { fresh: true });
            ensureShareActions();
            if (result.postseason && result.postseason.label) setText('winnerBadge', 'Model favorite: ' + winnerText(result, one) + ' \u00b7 ' + (result.postseason.shortLabel || result.postseason.label));
        } catch (e) { }
        /* SHARE_YOUR_TAKE_20260927: static/js/tmr-take.js places its composer after the result card. */
        try {
            document.dispatchEvent(new CustomEvent('tmr:sim-result', { detail: {
                sport: 'mlb', away: { name: result.away.name, abbr: result.away.abbreviation },
                home: { name: result.home.name, abbr: result.home.abbreviation },
                away_wp: one.win.away / 100, home_wp: one.win.home / 100, winner: one.winner,
                simulations: null,
                anchor: resultCard
            } }));
        } catch (e) { }
    }

    function renderLoading(away, home) {
        var shell = byId('projectionShell');
        var resultCard = byId('resultCard');
        if (shell) shell.setAttribute('data-projection-state', 'loading');
        var emptyState = byId('projectionEmptyState');
        if (emptyState) emptyState.setAttribute('data-empty-state', 'hidden');
        var probabilityLab = byId('probabilityLab');
        if (probabilityLab) probabilityLab.setAttribute('data-probability-state', 'empty');
        if (resultCard) resultCard.setAttribute('data-result-state', 'loading');
        setText('winnerBadge', 'Running baseline sim...');
        setText('awayScoreLabel', away ? away.name : 'Team A');
        setText('homeScoreLabel', home ? home.name : 'Team B');
        setText('keyExplanationValue', 'Calculating internal baseline ratings, run environment, era context, and matchup strength.');
        setText('projectionNotice', 'Running simulation from internal baseline team ratings. No live odds, injuries, weather, or starters are being loaded.');
        renderDataModeStatus();
    }

    function switchMode(mode) {
        state.preset = mode === 'historical' || mode === 'mixed' ? mode : 'current';
        if (state.preset === 'historical') {
            state.awayPool = 'historical';
            state.homePool = 'historical';
        } else if (state.preset === 'mixed') {
            state.awayPool = 'current';
            state.homePool = 'historical';
        } else {
            state.awayPool = 'current';
            state.homePool = 'current';
        }
        state.awayTeamId = poolTeams(state.awayPool)[0].id;
        state.homeTeamId = poolTeams(state.homePool)[1] ? poolTeams(state.homePool)[1].id : poolTeams(state.homePool)[0].id;
        state.awayPitcherId = '';
        state.homePitcherId = '';
        state.awayPitcherTouched = false;
        state.homePitcherTouched = false;
        state.simulation = null;
        state.aggregate = null;
        renderSelectors();
        renderResult(null);
    }

    // MLB_SPLIT_20261226: the page downloads the game engine as a second file after it has
    // drawn (scripts/build_mlb_sim_bundle.cjs). Read as one file, as the tests do, there is
    // no loader and the engine is already here.
    function engineReady() {
        return window.TMR_MLB_ENGINE_LOADER ? window.TMR_MLB_ENGINE_LOADER() : Promise.resolve();
    }

    function runSimulation() {
        var away = findTeamInPool(state.awayTeamId, state.awayPool);
        var home = findTeamInPool(state.homeTeamId, state.homePool);
        if (!away || !home || away.id === home.id) {
            setText('projectionNotice', 'Select two different teams to run a simulation. No output was generated.');
            return Promise.resolve(null);
        }
        renderLoading(away, home);
        setLiveInputsForMatchup(away, home);
        setText('projectionNotice', 'Loading verified MLB active roster names before rendering the player box score.');
        // Wait (briefly) for the page's initial live-context fetch (schedule/board/injury
        // data) so this simulation uses full context on the FIRST render. Previously,
        // loadLiveContext() would instead silently re-simulate and replace an
        // already-displayed box score once it finished loading late, which reset any
        // in-progress play-by-play playback and changed the final score under the
        // user's eyes. A capped wait here means state.simulation is only ever set once
        // per click. See PBP_PLAYBACK_STATE_RESET_FIX_20260725.
        var liveContextWait = state.liveContextPromise ? Promise.race([
            state.liveContextPromise,
            new Promise(function (resolve) { setTimeout(resolve, 2500); })
        ]) : Promise.resolve();
        return liveContextWait.then(function () {
            setLiveInputsForMatchup(away, home);
            return Promise.all([
                ensureRostersForTeams(away, home),
                fetchBackendProjectionStatus(state.activeLiveContext),
                fetchLeagueSeasonStrength(),
                fetchBullpenWorkload(away), fetchBullpenWorkload(home), engineReady(),
                // POSTSEASON_MODE_20261001: resolves null outside late Sep to Nov
                // and on any failure, so it can never block a regular season run.
                (away.era === 'current' && home.era === 'current') ? fetchPostseasonSeries() : Promise.resolve(null)
            ]);
        }).then(function () {
            setLiveInputsForMatchup(away, home);
            renderPitcherOptions('away', away, state.activeLiveContext);
            renderPitcherOptions('home', home, state.activeLiveContext);
            state.simulationCount = 1;
            // POSTSEASON_MODE_20261001: a live, unfinished postseason series between
            // these two clubs switches the engine into playoff mode for this game.
            var psSeries = postseasonContextFor(away, home);
            var psOpts = psSeries && !psSeries.isOver ? { postseason: postseasonGameOpts(psSeries), playOne: true } : { playOne: true };
            // SHARE_RESULT_20261001: a shared link's seed is used once, for the
            // matchup it was shared for.
            var sharedSeed = null;
            if (state.pendingShare && state.pendingShare.away === away.abbreviation && state.pendingShare.home === home.abbreviation) {
                sharedSeed = state.pendingShare.seed;
                state.pendingShare = null;
            }
            var seed = sharedSeed || 'single-' + Date.now(), tap = labTap();
            var sim = simulate(away, home, state.activeLiveContext, seed, false, state.simWeatherCondition, Object.assign({ labTap: tap }, psOpts));
            labLast = sim && {
                sim: sim, run: tap.run(sim), seed: seed, away: away, home: home, context: state.activeLiveContext, weather: state.simWeatherCondition, opts: psOpts,
                awayPitcher: selectedPitcher('away', away, state.activeLiveContext), homePitcher: selectedPitcher('home', home, state.activeLiveContext)
            };
            if (sim) sim.postseasonSeries = psSeries || null;
            state.simulation = sim;
            state.restored = false;
            renderResult(state.simulation);
            saveLastResult();
            return state.simulation;
        }).catch(function (err) {
            if (!err || err.engineMissing !== true) throw err;
            renderResult(null);
            setText('projectionNotice', 'The game engine did not finish downloading. Check your connection and press Run Simulation.');
            return null;
        });
    }
    // MLB_RESULT_RESTORE_20261105: a refresh or Back keeps the result the visitor already
    // ran. Same tab only, read back as data; it never starts a run.
    var LAST_KEY = 'tmr_mlb_last_v1';
    var LAST_KEPT = ['awayPool', 'homePool', 'awayTeamId', 'homeTeamId', 'awayPitcherId', 'homePitcherId', 'awayPitcherTouched', 'homePitcherTouched'];
    function keepResult() {
        var keep = { at: Date.now(), sim: state.simulation, sel: {} };
        LAST_KEPT.forEach(function (k) { keep.sel[k] = state[k]; });
        keep.live = state.restored ? state.keptLive || null : keepLive(state.simulation);
        return keep;
    }
    // The roster, pitcher lines and Statcast numbers shown with a result, as they stood when
    // it ran, so the same result still shows the same bullpens after the clubs change.
    function keepLive(sim) {
        if (!sim || !sim.away || !sim.home) return null;
        var lc = state.liveContext, live = { season: seasonYear(), teamRosters: {}, playerStats: {}, playerProfiles: {}, statcast: { pitcher: {} } };
        [sim.away, sim.home].forEach(function (team) {
            var roster = team.era === 'current' && lc.teamRosters && lc.teamRosters[team.abbreviation];
            if (!roster || !Array.isArray(roster.players)) return;
            live.teamRosters[team.abbreviation] = roster;
            roster.players.forEach(function (p) {
                if (!p.mlbId || !isPitcherPosition(p.position)) return;
                var key = p.mlbId + ':pitching', profile = lc.playerProfiles && lc.playerProfiles[p.mlbId];
                if (lc.playerStats && lc.playerStats[key]) live.playerStats[key] = lc.playerStats[key];
                if (profile) live.playerProfiles[p.mlbId] = { pitchHand: profile.pitchHand };
            });
        });
        [sim.awayPitcher, sim.homePitcher].forEach(function (p) {
            var sc = p && p.mlbId && cachedStatcast(p.mlbId, 'pitcher');
            if (sc) live.statcast.pitcher[String(p.mlbId)] = sc;
        });
        return live;
    }
    function showKept(kept) {
        LAST_KEPT.forEach(function (k) { state[k] = kept.sel[k]; });
        state.simulationCount = 1;
        state.simulation = kept.sim;
        state.restored = true;
        state.keptLive = kept.live || null;
        renderSelectors();
        // The kept rosters are only for drawing this result; a new run loads its own.
        var current = state.liveContext;
        if (kept.live) state.liveContext = Object.assign({}, current, kept.live);
        try { renderResult(state.simulation); } finally { state.liveContext = current; }
        return true;
    }
    // SIM_SHARE_SHORTLINK_20261206: a short link (/s/<id>) serves this page with the saved
    // result in it. It is shown as saved; nothing is run.
    function showSnapshot() {
        var snap = typeof window !== 'undefined' && window.__TMR_SNAPSHOT__;
        var kept = snap && snap.card && snap.card.sport === 'mlb' && snap.state;
        if (!kept || !kept.sim || !kept.sim.boxScore || !kept.sel || !/^\/s\//.test(window.location.pathname)) return false;
        return showKept(kept);
    }
    function saveLastResult() {
        try {
            if (!state.simulation) return;
            // A new run leaves a short link's saved result behind, so the address does too.
            if (/^\/s\//.test(window.location.pathname)) window.history.replaceState(null, '', '/mlb-simulator/');
            if (typeof sessionStorage === 'undefined') return;
            sessionStorage.setItem(LAST_KEY, JSON.stringify(keepResult()));
        } catch (e) { /* storage full or blocked: the page simply starts fresh */ }
    }
    function restoreLastResult() {
        try {
            if (state.pendingShare || typeof sessionStorage === 'undefined') return false;
            if (typeof window !== 'undefined' && /[?&](away|home|simAway|simHome|preset|tmrAutoRun)=/.test(window.location.search || '')) return false;
            var raw = sessionStorage.getItem(LAST_KEY);
            if (!raw) return false;
            var kept = JSON.parse(raw);
            if (!kept || !kept.sim || !kept.sim.boxScore || Date.now() - kept.at > 6 * 3600 * 1000) return false;
            return showKept(kept);
        } catch (e) { return false; }
    }
    function copyBoxScore() {
        if (!state.simulation) return;
        var text = boxScoreText(state.simulation);
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
                setText('projectionNotice', 'Box score copied to clipboard.');
            }).catch(function () {
                setText('projectionNotice', 'Copy failed in this browser. Save Box Score is still available.');
            });
        } else {
            setText('projectionNotice', 'Clipboard copy is unavailable in this browser. Save Box Score is still available.');
        }
    }
    function saveBoxScore() {
        if (!state.simulation) return;
        var text = boxScoreText(state.simulation);
        var filename = boxScoreFilename(state.simulation);
        if (typeof Blob === 'undefined' || typeof window === 'undefined' || !window.URL || !document.createElement || !document.body) {
            setText('projectionNotice', 'File save is unavailable in this browser.');
            return;
        }
        var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        var url = window.URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        setText('projectionNotice', 'Box score saved as ' + filename + '.');
    }
    function viewBoxScore(event) {
        if (event && event.preventDefault) event.preventDefault();
        if (!state.simulation) {
            setText('projectionNotice', 'Run a simulation first. The box score appears automatically after a completed simulation.');
            return;
        }
        var panel = byId('boxScorePanel');
        if (!panel) return;
        if (typeof panel.scrollIntoView === 'function') {
            panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (typeof window !== 'undefined') {
            window.location.hash = 'boxScorePanel';
        }
    }

    function normalizeBoardResponse(data) {
        if (Array.isArray(data)) return data;
        if (data && Array.isArray(data.games)) return data.games;
        return [];
    }

    function loadLiveContext() {
        state.liveContext.status = 'loading';
        renderDataModeStatus();
        var base = apiBaseUrl();
        // ESPN_SIM_PROXY_20260901. These used to hit ESPN directly. ESPN's edge
        // answers 403 to browser User-Agents and a 403 carries no CORS header, so
        // every one of them failed and the simulator silently ran on baseline
        // ratings with no starters, records, form or injuries. The backend fetches
        // ESPN server side and returns the same shape, trimmed to what we read.
        var espnUrls = recentEspnDates().map(function (date) {
            return base + '/games/espn/mlb/scoreboard?dates=' + encodeURIComponent(date);
        });
        fetchStatcastExpected();
        fetchTeamOaa();
        return Promise.allSettled([
            fetchJson(base + '/games?sport=baseball_mlb'),
            fetchJson(base + '/games/board/baseball_mlb')
        ].concat(espnUrls.map(fetchJson))).then(function (results) {
            var schedule = results[0].status === 'fulfilled' && results[0].value && Array.isArray(results[0].value.games) ? results[0].value.games : [];
            var board = results[1].status === 'fulfilled' ? normalizeBoardResponse(results[1].value) : [];
            var espnEventsByDate = results.slice(2).map(function (result) {
                return result.status === 'fulfilled' && result.value && Array.isArray(result.value.events) ? result.value.events.map(extractEspnEvent).filter(Boolean) : [];
            });
            var espnEvents = espnEventsByDate[0] || [];
            var recentEvents = espnEventsByDate.reduce(function (all, events) { return all.concat(events); }, []).filter(function (event) { return event && event.completed; });
            var summaryRequests = espnEvents.slice(0, 20).filter(function (event) { return event && event.id; }).map(function (event) {
                return fetchJson(base + '/games/espn/mlb/summary?event=' + encodeURIComponent(event.id)).then(function (summary) {
                    return { id: event.id, summary: summary };
                });
            });
            return Promise.allSettled(summaryRequests).then(function (summaryResults) {
                var summaries = {};
                summaryResults.forEach(function (result) {
                    if (result.status === 'fulfilled' && result.value && result.value.id) summaries[result.value.id] = result.value.summary;
                });
                // LIVE_CONTEXT_KEEP_ALL_20261105: start from the old object. The list below
                // left out teamTransactions, priorStats, teamPrior and teamSeason, so a load
                // landing during a roster fetch threw and that club got a synthetic lineup.
                state.liveContext = Object.assign({}, state.liveContext, {
                    status: schedule.length || board.length || espnEvents.length ? 'available' : 'unavailable',
                    loadedAt: new Date().toISOString(),
                    scheduleGames: schedule,
                    boardGames: board,
                    espnEvents: espnEvents,
                    espnSummaries: summaries,
                    // ROSTER ACCURACY FIX (June 4, 2026): preserve ALL live caches, not
                    // just teamRosters. Replacing this object used to wipe playerStats /
                    // playerProfiles / playerSplits / todaySchedule / teamInjured, which
                    // (a) threw in in-flight fetch callbacks and (b) silently degraded
                    // lineup slots from real player stats to synthetic vectors.
                    teamRosters: state.liveContext.teamRosters || {},
                    playerStats: state.liveContext.playerStats || {},
                    playerProfiles: state.liveContext.playerProfiles || {},
                    playerSplits: state.liveContext.playerSplits || {},
                    todaySchedule: state.liveContext.todaySchedule || null,
                    teamInjured: state.liveContext.teamInjured || {},
                    statcast: state.liveContext.statcast || null,
                    teamOaa: state.liveContext.teamOaa || null,
                    recentEvents: recentEvents,
                    error: null
                });
                renderSelectors();
                // NOTE: this used to re-simulate and re-render an already-displayed game
                // once live context finished loading late, silently replacing the score
                // and wiping play-by-play playback state out from under the user. That
                // race is now avoided by having runSimulation() wait on
                // state.liveContextPromise up front, so no simulation is ever run twice
                // for one click. See PBP_PLAYBACK_STATE_RESET_FIX_20260725.
            });
        }).catch(function (error) {
            state.liveContext.status = 'unavailable';
            state.liveContext.error = error && error.message || 'Live context unavailable';
            renderSelectors();
        });
    }

    /**
     * Say, in the open, whether a sportsbook is inside this number.
     *
     * In market-informed mode the visitor is told the book, the moment the
     * snapshot was taken and how much of it went in. When the mode is on but no
     * board matched the game, that is said too, because "market-informed" with no
     * market is a pure run and must not be presented as anything else.
     */
    function renderMarketModeNote(influence) {
        var note = byId('simMarketModeNote');
        if (!note) return;
        var mode = (influence && influence.mode) || state.marketMode;
        if (mode !== 'market') {
            note.textContent = "Pure TMR simulation: this projection uses TMR's own model only - "
                + 'rosters, players, park, weather and game context. No sportsbook odds or '
                + 'totals are consulted.';
            return;
        }
        if (!influence || !influence.appliedToRunEnvironment) {
            note.textContent = 'Market-informed mode is selected, but no sportsbook board matched '
                + 'this game, so nothing from the market was used. This projection is the pure '
                + 'TMR model.';
            return;
        }
        var parts = [];
        if (influence.appliedToRunEnvironment) {
            parts.push(Math.round(influence.runEnvironmentWeight * 100) + '% of the posted total into the projected scoring');
        }
        note.textContent = 'MARKET-INFORMED: this projection blends ' + parts.join(' and ')
            + '. Source: ' + (influence.book || 'sportsbook board')
            + (influence.snapshotAt ? ', snapshot taken ' + influence.snapshotAt : ', snapshot time not reported by the board')
            + '. The moneyline is shown beside the model for comparison and is not blended in'
            + '. Because a sportsbook is inside this number, it is not evidence of independent '
            + 'model accuracy.';
    }

    // HUB_PRESETS_20261105: one tap fills the builder, so a visitor with no games on the
    // board still has something to run. The run itself stays behind the Run button and
    // its gate; a preset only chooses the teams.
    var SIM_PRESETS = {
        'ws-rematch': { away: ['current', 'current-tb'], home: ['current', 'current-mil'], mode: 'current' },
        classic: { away: ['current', 'current-mil'], home: ['historical', 'classic-1927-nyy'], mode: 'mixed' },
        dream: { away: ['historical', 'classic-1975-cin'], home: ['historical', 'classic-1927-nyy'], mode: 'historical' }
    };
    function applyPreset(name) {
        var p = SIM_PRESETS[name];
        if (!p || !findTeamInPool(p.away[1], p.away[0]) || !findTeamInPool(p.home[1], p.home[0])) return false;
        state.preset = p.mode;
        state.awayPool = p.away[0]; state.homePool = p.home[0];
        state.awayTeamId = p.away[1]; state.homeTeamId = p.home[1];
        state.awayPitcherId = ''; state.homePitcherId = '';
        state.awayPitcherTouched = false; state.homePitcherTouched = false;
        state.simulation = null; state.aggregate = null;
        renderSelectors();
        renderResult(null);
        return true;
    }
    function wireEvents() {
        if (document.querySelectorAll) {
            Array.prototype.forEach.call(document.querySelectorAll('[data-sim-preset]') || [], function (a) {
                a.addEventListener('click', function () { applyPreset(a.getAttribute('data-sim-preset')); });
            });
        }
        // HEADSHOTS_20261001: hide a headshot that fails to load so the initials
        // underneath show. One capture listener covers every render.
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
            document.addEventListener('error', function (e) {
                var t = e && e.target;
                if (t && t.getAttribute && t.getAttribute('data-tmr-hs') === '1') {
                    t.style.display = 'none';
                    if (t.parentNode && t.parentNode.classList) t.parentNode.classList.add('tmr-hs-noimg');
                }
            }, true);
        }
        var away = byId('awayTeamSelect');
        var home = byId('homeTeamSelect');
        var awayPool = byId('awayPoolSelect');
        var homePool = byId('homePoolSelect');
        var awayPitcherSelect = byId('awayPitcherSelect');
        var homePitcherSelect = byId('homePitcherSelect');
        var run = byId('runSimulationButton');
        var simWeatherSelect = byId('simWeatherSelect');
        if (simWeatherSelect) {
            simWeatherSelect.addEventListener('change', function () {
                state.simWeatherCondition = simWeatherSelect.value;
                var note = byId('simWeatherNote');
                if (note) {
                    var cond = simWeatherByKey(state.simWeatherCondition);
                    note.textContent = cond.label + ': ' + cond.description + (cond.delayChance > 0 ? '' : ' This is a simulated condition you choose for this game - not a verified live forecast.');
                }
            });
        }
        var refresh = byId('refreshTeamsButton');
        var copyBox = byId('copyBoxScoreButton');
        var saveBox = byId('saveBoxScoreButton');
        var viewBox = byId('viewBoxScoreLink');
        var viewBoxControl = byId('viewBoxScoreControl');
        var current = byId('currentModeButton');
        var historical = byId('historicalModeButton');
        var mixed = byId('mixedModeButton');
        if (awayPool) awayPool.addEventListener('change', function () { state.awayPool = awayPool.value === 'historical' ? 'historical' : 'current'; state.preset = 'custom'; state.awayTeamId = poolTeams(state.awayPool)[0].id; state.awayPitcherId = ''; state.awayPitcherTouched = false; state.simulation = null; state.aggregate = null; renderSelectors(); renderResult(null); });
        if (homePool) homePool.addEventListener('change', function () { state.homePool = homePool.value === 'historical' ? 'historical' : 'current'; state.preset = 'custom'; state.homeTeamId = poolTeams(state.homePool)[0].id; state.homePitcherId = ''; state.homePitcherTouched = false; state.simulation = null; state.aggregate = null; renderSelectors(); renderResult(null); });
        if (away) away.addEventListener('change', function () { state.awayTeamId = away.value; state.awayPitcherId = ''; state.awayPitcherTouched = false; state.simulation = null; state.aggregate = null; renderSelectors(); renderResult(null); });
        if (home) home.addEventListener('change', function () { state.homeTeamId = home.value; state.homePitcherId = ''; state.homePitcherTouched = false; state.simulation = null; state.aggregate = null; renderSelectors(); renderResult(null); });
        if (awayPitcherSelect) awayPitcherSelect.addEventListener('change', function () {
            state.awayPitcherId = awayPitcherSelect.value;
            state.awayPitcherTouched = true;
            state.simulation = null;
            state.aggregate = null;
            renderPitcherOptions('away', findTeamInPool(state.awayTeamId, state.awayPool), state.activeLiveContext);
            renderResult(null);
        });
        if (homePitcherSelect) homePitcherSelect.addEventListener('change', function () {
            state.homePitcherId = homePitcherSelect.value;
            state.homePitcherTouched = true;
            state.simulation = null;
            state.aggregate = null;
            renderPitcherOptions('home', findTeamInPool(state.homeTeamId, state.homePool), state.activeLiveContext);
            renderResult(null);
        });
        if (run) run.addEventListener('click', runSimulation);
        var depthSelect = byId('simDepthSelect');
        if (depthSelect) {
            // SIM_LIVE_GAME_20261227: the page asks for the depth its menu opens on (10,000 games, like
            // the other three simulators). A direct call to simulate() keeps its own default.
            if (!state.wpSamples && Number(depthSelect.value) > 0) state.wpSamples = Number(depthSelect.value);
            depthSelect.value = String(state.wpSamples || 2000);
            depthSelect.addEventListener('change', function () {
                var v = Number(depthSelect.value);
                state.wpSamples = v > 0 ? v : null;
                var note = byId('simDepthNote');
                if (note) {
                    // The error is 1/(2*sqrt(n)) as a share, shown as points.
                    var err = (50 / Math.sqrt(v)).toFixed(1);
                    note.textContent = 'The win probability is the share of simulated games won, so it carries about ' + err
                        + ' percentage points of sampling error. A difference smaller than that '
                        + 'between two scenarios is noise, not a finding.';
                }
            });
        }
        var marketModeSelect = byId('simMarketModeSelect');
        if (marketModeSelect) {
            marketModeSelect.value = state.marketMode;
            marketModeSelect.addEventListener('change', function () {
                state.marketMode = 'pure'; // NO_MARKET_INPUT_20261101
                // The note describes the mode before a run and the actual influence
                // after one, so it is never stale against the selector.
                renderMarketModeNote(null);
            });
        }
        if (copyBox) copyBox.addEventListener('click', copyBoxScore);
        if (saveBox) saveBox.addEventListener('click', saveBoxScore);
        if (viewBox) viewBox.addEventListener('click', viewBoxScore);
        if (viewBoxControl) viewBoxControl.addEventListener('click', viewBoxScore);
        if (refresh) refresh.addEventListener('click', function () { switchMode('current'); });
        if (current) current.addEventListener('click', function () { switchMode('current'); });
        if (historical) historical.addEventListener('click', function () { switchMode('historical'); });
        if (mixed) mixed.addEventListener('click', function () { switchMode('mixed'); });
    }

    function init() {
        state.pendingShare = readShareParams();
        if (state.pendingShare && typeof window !== 'undefined' && window.TMRSimShare && window.TMRSimShare.verifyReplay) window.TMRSimShare.verifyReplay(function () { return window.TMRSimShare.fromMlb(state.simulation); });
        wireEvents();
        renderSelectors();
        renderResult(null);
        if (!showSnapshot()) restoreLastResult();
        state.liveContextPromise = loadLiveContext();
        if (typeof window !== 'undefined' && window.location && /[?&]tmrAutoRun=ari-atl\b/.test(window.location.search || '')) {
            setTimeout(function () {
                state.awayPool = 'current';
                state.homePool = 'current';
                state.awayTeamId = 'current-ari';
                state.homeTeamId = 'current-atl';
                state.awayPitcherId = '';
                state.homePitcherId = '';
                renderSelectors();
                runSimulation();
            }, 350);
        }
    }

    window.TMRMlbSimulator = {
        uiBuild: UI_BUILD,
        lab: { info: labInfo, scenario: labScenario },
        projectedBox: projectedBox, playedGame: playedGame, gamesRun: gamesRun, teamColors: teamColors, teamLogoUrl: teamLogoUrl,
        playedNotes: playedNotes, playedDecisions: playedDecisions, playedSubNotes: playedSubNotes,
        state: state,
        applyPreset: applyPreset,
        simPresets: SIM_PRESETS,
        fetchTeamRoster: fetchTeamRoster,
        fetchLineupUsage: fetchLineupUsage,
        fetchRateFeed: fetchRateFeed, setRateFeed: setRateFeed, expectedTotal: expectedTotal,
        usualLineupFromUsage: usualLineupFromUsage,
        fieldableRosterOrder: fieldableRosterOrder,
        prefetchPlayerStatsForRoster: prefetchPlayerStatsForRoster,
        localTeams: LOCAL_TEAMS,
        liveInputs: LIVE_INPUT_SOURCES,
        loadLiveContext: loadLiveContext,
        selectedLiveContext: selectedLiveContext,
        pitcherOptionsFor: pitcherOptionsFor,
        // Same preparation a run does, for the slate board (mlb-slate-board.js).
        loadForBoard: function (away, home) { return Promise.all([fetchLeagueSeasonStrength(), fetchBullpenWorkload(away), fetchBullpenWorkload(home), engineReady()]); },
        runSimulation: runSimulation,
        simulate: simulate,
        simWeatherConditions: SIM_WEATHER_CONDITIONS,
        simWeatherByKey: simWeatherByKey,
        onePrediction: onePrediction,
        boxScoreText: boxScoreText,
        copyBoxScore: copyBoxScore,
        saveBoxScore: saveBoxScore,
        viewBoxScore: viewBoxScore,
        rosterSourceForTeam: rosterSourceForTeam,
        applyPreset: applyPreset,
        simPresets: SIM_PRESETS,
        fetchTeamRoster: fetchTeamRoster,
        validatedRosterForTeam: validatedRosterForTeam,
        collectMlbTeamRoster: collectMlbTeamRoster,
        todaysLineupForTeam: todaysLineupForTeam,
        teamRosterUrl: teamRosterUrl,
        // LINEUP_INTEGRITY_20260722 verification hooks (read-only)
        collectRecentStartingLineup: collectRecentStartingLineup,
        startersBySlotFromBoxscore: startersBySlotFromBoxscore,
        fetchRecentStartingLineup: fetchRecentStartingLineup,
        fetchTodaysTransactions: fetchTodaysTransactions,
        fetchInjuredRoster: fetchInjuredRoster,
        lineupFreshnessNote: lineupFreshnessNote,
        lineupStatusFor: lineupStatusFor,
        // Test-only hook (additive, no runtime effect): lets the offline validation
        // harness drive the plate-appearance engine with controlled inputs and read
        // raw per-game accumulators for integrity + distribution calibration.
        // POSTSEASON_MODE_20261001: pure helpers for the offline tests.
        _postseason: {
            ROUNDS: POSTSEASON_ROUNDS,
            isPostseasonGameType: isPostseasonGameType,
            seriesWinsNeeded: seriesWinsNeeded,
            seriesHomeSeed: seriesHomeSeed,
            seriesStateText: seriesStateText,
            seriesContextFromFeed: seriesContextFromFeed,
            findSeriesForTeams: findSeriesForTeams,
            planSeriesRotation: planSeriesRotation,
            runSeriesMonteCarlo: runSeriesMonteCarlo,
            relieverUnavailable: relieverUnavailable,
            simulatePostseasonSeries: simulatePostseasonSeries,
            postseasonGameOpts: postseasonGameOpts,
            headshotHtml: headshotHtml,
            shareUrlFor: shareUrlFor,
            shareTextFor: shareTextFor,
            todaysRecordForTeam: todaysRecordForTeam,
            recentLineupUrl: recentLineupUrl
        },
        _engine: {
            state: state, elNewLog: elNewLog, pitcherQualityFor: pitcherQualityFor, evAllBatters: evAllBatters, evStarterOuts: evStarterOuts, teamIds: MLB_TEAM_IDS,
            buildEventInputs: buildEventInputs,
            evSimGame: evSimGame,
            eventWinProbability: eventWinProbability,
            evActivePitcher: evActivePitcher,
            starterPitchLimit: starterPitchLimit,
            evDefPitcher: evDefPitcher,
            MOP_UP_FACTOR: MOP_UP_FACTOR,
            evRelieverArms: evRelieverArms, evApplyBullpenLedger: evApplyBullpenLedger, distAtLeast: distAtLeast, propChances: propChances,
            parkHrFactor: parkHrFactor,
            starterResidualRunAdjustment: starterResidualRunAdjustment,
            starterResidual: starterResidual,
            starterShare: starterShare,
            league: EV_LEAGUE,
            // TMR_EVENTLOG_20260723: event log + reducers, exposed so the offline
            // validators can fold a real game and assert every reconciliation rule.
            elNewLog: elNewLog,
            evPitchSequence: evPitchSequence,
            foldLineScore: foldLineScore,
            foldBatting: foldBatting,
            foldPitching: foldPitching,
            foldPlayByPlay: foldPlayByPlay,
            foldNotes: foldNotes,
            elReconcile: elReconcile,
            pitcherDecisions: pitcherDecisions,
            seasonYear: seasonYear,
            marcelEra: marcelEra, marcelTeamSeason: marcelTeamSeason, marcelPriorOps: marcelPriorOps, priorSeasonYear: priorSeasonYear, fetchPriorSeasonLines: fetchPriorSeasonLines, // MARCEL_PRIOR_20261101
            evDecisionsFromEvents: evDecisionsFromEvents,
            evTurningPoint: evTurningPoint,
            assembleEventBoxScore: assembleEventBoxScore,
            evPitcherRows: evPitcherRows,
            gameStatusLabel: gameStatusLabel,
            simWeatherByKey: simWeatherByKey,
            simWeatherConditions: SIM_WEATHER_CONDITIONS,
            buildBoxScore: buildBoxScore,
            makeSyntheticBench: makeSyntheticBench,
            EL_INJURY: EL_INJURY,
            EL_EJECT: EL_EJECT,
            EL_TYPES: EL_TYPES,
            ipStringToOuts: ipStringToOuts,
            ipStringToDecimal: ipStringToDecimal,
            INJURY_GAME_CAP: INJURY_GAME_CAP,
            evStarterOuts: evStarterOuts,
            ROLE_OUT_CAP: ROLE_OUT_CAP
        }
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
    if (window.TMR_MLB_ENGINE_LOADER) {
        var fetchEngineEarly = function () { engineReady().catch(function () {}); };
        if (document.readyState === 'complete') fetchEngineEarly();
        else window.addEventListener('load', fetchEngineEarly);
    }
})();
