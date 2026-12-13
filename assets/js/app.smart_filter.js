(function app_smart_filter(smart_filter, $)
{
    var SmartFilterQuery = [];
    var SmartFilterTextConditions = [];

    var configuration = {
        a: [add_string_sf, 'flavor', Translator.trans('decks.smartfilter.filters.flavor')],
        b: [add_integer_sf, 'claim', Translator.trans('decks.smartfilter.filters.claim')],
        c: [add_integer_sf, 'cycle', Translator.trans('decks.smartfilter.filters.cycle')],
        e: [add_string_sf, 'pack_code', Translator.trans('decks.smartfilter.filters.pack_code')],
        f: [add_string_sf, 'faction_code', Translator.trans('decks.smartfilter.filters.faction_code')],
        g: [add_boolean_sf, 'is_intrigue', Translator.trans('decks.smartfilter.filters.is_intrigue')],
        h: [add_integer_sf, 'reserve', Translator.trans('decks.smartfilter.filters.reserve')],
        i: [add_string_sf, 'illustrator', Translator.trans('decks.smartfilter.filters.illustrator')],
        j: [add_restriction_sf, 'code', Translator.trans('decks.smartfilter.filters.restrictions')],
        d: [add_string_sf, 'designer', Translator.trans('decks.smartfilter.filters.designer')],
        k: [add_string_sf, 'traits', Translator.trans('decks.smartfilter.filters.traits')],
        l: [add_boolean_sf, 'is_loyal', Translator.trans('decks.smartfilter.filters.is_loyal')],
        m: [add_boolean_sf, 'is_military', Translator.trans('decks.smartfilter.filters.is_military')],
        n: [add_income_sf, 'income', Translator.trans('decks.smartfilter.filters.income')],
        o: [add_integer_sf, 'cost', Translator.trans('decks.smartfilter.filters.cost')],
        p: [add_boolean_sf, 'is_power', Translator.trans('decks.smartfilter.filters.is_power')],
        r: [add_string_sf, 'rarity_code', Translator.trans('decks.smartfilter.filters.rarity')],
        s: [add_strength_sf, 'strength', Translator.trans('decks.smartfilter.filters.strength')],
        t: [add_string_sf, 'type_code', Translator.trans('decks.smartfilter.filters.type_code')],
        u: [add_boolean_sf, 'is_unique', Translator.trans('decks.smartfilter.filters.is_unique')],
        v: [add_integer_sf, 'initiative', Translator.trans('decks.smartfilter.filters.initiative')],
        x: [add_text_sf, 'text', Translator.trans('decks.smartfilter.filters.text')],
        y: [add_integer_sf, 'quantity', Translator.trans('decks.smartfilter.filters.quantity')]
    };

    /**
     * called when the list is refreshed
     * @memberOf smart_filter
     */
    smart_filter.get_query = function get_query(query)
    {
        return _.extend(query, SmartFilterQuery);
    };

    /**
     * called when the filter input is modified
     * @memberOf smart_filter
     */
    smart_filter.update = function update(value)
    {
        var conditions = filterSyntax(value);
        SmartFilterQuery = {};
        SmartFilterTextConditions = [];
    
        for(var i = 0; i < conditions.length; i++) {
            var condition = conditions[i];
            var type = condition.shift();
            var operator = condition.shift();
            var values = condition;
    
            var tools = configuration[type];
            if(tools) {
                tools[0].call(this, tools[1], operator, values);
            }
        }
    
        if (SmartFilterTextConditions.length === 1) {
            SmartFilterQuery.text = SmartFilterTextConditions[0].text;
        } else if (SmartFilterTextConditions.length > 1) {
            SmartFilterQuery['$and'] = (SmartFilterQuery['$and'] || []).concat(SmartFilterTextConditions);
        }
    };


    smart_filter.get_help = function get_help()
    {
        var items = _.map(Object.keys(configuration).sort(), function (key)
        {
            return '<li><tt>' + key + '</tt> &ndash; ' + configuration[key][2] + '</li>';
        });
        return '<ul>' + items.join('') + '</ul><p>' + Translator.trans('decks.smartfilter.example') + '</p>';
    }

    function add_strength_sf(key, operator, values)
    {
        // special case - strength equality check on 'X' or 'x'.
        if (operator === ':' && 1 === values.length && /^x$/i.test(values[0])) {
            SmartFilterQuery['$and'] = [
                { type_code: 'character' },
                { strength: { '$eq': null } }
            ];
            return;
        }
        // for any other strength filter input use the int comparison method.
        return add_integer_sf(key, operator, values);
    }

    function add_restriction_sf(key, operator, values)
    {
        if (operator === ':' || operator === '!') {
            var rl = app.data.getBestSelectedRestrictedList();
            var codes = get_restriction_codes(rl, values);
            var query = operator === '!' ? { '$nin' : codes } : { '$in' : codes };
            // allow for combinations of restriction filters.
            if (!SmartFilterQuery.hasOwnProperty(key)) {
                SmartFilterQuery[key] = { '$and': [] };
            }
            SmartFilterQuery[key]['$and'].push(query);
        }
    }

    function get_restriction_codes(rl, values)
    {
        if (!rl || !rl.contents) {
            return [];
        }

        var codes = [];

        values.forEach(function (rawValue) {
            var value = String(rawValue).toLowerCase();

            if (value === 'j') {
                codes = codes.concat(rl.contents.joust.restricted || []);
            } else if (value === 'm') {
                codes = codes.concat(rl.contents.melee.restricted || []);
            } else {
                var match = /^(p|mp)([1-9][0-9]*)?$/.exec(value);

                if (match) {
                    var format = match[1] === 'p' ? 'joust' : 'melee';
                    var prefix = match[1] === 'p' ? 'P' : 'MP';

                    (rl.contents[format].restricted_pods || []).forEach(function (pod) {
                        if (!match[2] || pod.title.toUpperCase() === prefix + match[2]) {
                            codes = codes.concat(pod.cards || []);

                            if (pod.restricted) {
                                codes.push(pod.restricted);
                            }
                        }
                    });
                }
            }
        });

        return _.uniq(codes);
    }

    function add_integer_sf(key, operator, values)
    {
        for(var j = 0; j < values.length; j++) {
            values[j] = parseInt(values[j], 10);
        }
        switch(operator) {
            case ":":
                SmartFilterQuery[key] = {
                    '$in': values
                };
                break;
            case "<":
                SmartFilterQuery[key] = {
                    '$lt': values[0]
                };
                break;
            case ">":
                SmartFilterQuery[key] = {
                    '$gt': values[0]
                };
                break;
            case "!":
                SmartFilterQuery[key] = {
                    '$nin': values
                };
                break;
        }
    }

    function add_income_sf(key, operator, values)
    {
        if (operator === ':' && values.length === 1 && /^x$/i.test(values[0])) {
            SmartFilterQuery[key] = { '$eq': null };
            SmartFilterQuery.type_code = 'plot';
            return;
        }

        add_integer_sf(key, operator, values);
    }

    function add_string_sf(key, operator, values)
    {
        var regExps = [];
        var i, n;
        var zeroTraitsSearch = (('traits' === key) && (1 === values.length) && ('-' === values[0].trim()));

        for(i = 0, n = values.length; i < n; i++) {
            regExps[i] = new RegExp(values[i], 'i');
        }

        switch(operator) {
            case ":":
                if (zeroTraitsSearch) {
                    SmartFilterQuery[key] = {
                        '$eq': ''
                    };
                } else {
                    SmartFilterQuery[key] = {
                        '$in': regExps
                    };
                }

                break;
            case "!":
                if (zeroTraitsSearch) {
                    SmartFilterQuery[key] = {
                        '$ne': ''
                    };
                } else {
                    SmartFilterQuery[key] = {
                        '$nin': regExps
                    };
                }
                break;
        }
    }    
    function add_text_sf(key, operator, values)
    {
        if (operator !== ':' && operator !== '!') {
            return;
        }
    
        var regExps = values.map(function (value) {
            return new RegExp(value, 'i');
        });
    
        var condition = {};
        condition[key] = operator === ':'
            ? {'$in': regExps}
            : {'$nin': regExps};
    
        SmartFilterTextConditions.push(condition);
    }
    function add_boolean_sf(key, operator, values)
    {
        var value = parseInt(values.shift()), target = !!value;
        switch(operator) {
            case ":":
                SmartFilterQuery[key] = target;
                break;
            case "!":
                SmartFilterQuery[key] = {
                    '$ne': target
                };
                break;
        }
    }
    function filterSyntax(query)
    {
        // renvoie une liste de conditions (array)
        // chaque condition est un tableau à n>1 éléments
        // le premier est le type de condition (0 ou 1 caractère)
        // les suivants sont les arguments, en OR

        query = query.replace(/^\s*(.*?)\s*$/, "$1").replace('/\s+/', ' ');

        var list = [];
        var cond = null;
        // l'automate a 3 états :
        // 1:recherche de type
        // 2:recherche d'argument principal
        // 3:recherche d'argument supplémentaire
        // 4:erreur de parsing, on recherche la prochaine condition
        // s'il tombe sur un argument alors qu'il est en recherche de type, alors le
        // type est vide
        var etat = 1;
        while(query != "") {
            if(etat == 1) {
                if(cond !== null && etat !== 4 && cond.length > 2) {
                    list.push(cond);
                }
                // on commence par rechercher un type de condition
                if(query.match(/^(\w)([:<>!])(.*)/)) { // jeton "condition:"
                    cond = [RegExp.$1.toLowerCase(), RegExp.$2];
                    query = RegExp.$3;
                } else {
                    cond = ["", ":"];
                }
                etat = 2;
            } else {
                if(query.match(/^"([^"]*)"(.*)/) // jeton "texte libre entre guillements"
                        || query.match(/^([^\s]+)(.*)/) // jeton "texte autorisé sans guillements"
                        ) {
                    if((etat === 2 && cond.length === 2) || etat === 3) {
                        cond.push(RegExp.$1);
                        query = RegExp.$2;
                        etat = 2;
                    } else {
                        // erreur
                        query = RegExp.$2;
                        etat = 4;
                    }
                } else if(query.match(/^\|(.*)/)) { // jeton "|"
                    if((cond[1] === ':' || cond[1] === '!')
                            && ((etat === 2 && cond.length > 2) || etat === 3)) {
                        query = RegExp.$1;
                        etat = 3;
                    } else {
                        // erreur
                        query = RegExp.$1;
                        etat = 4;
                    }
                } else if(query.match(/^ (.*)/)) { // jeton " "
                    query = RegExp.$1;
                    etat = 1;
                } else {
                    // erreur
                    query = query.substr(1);
                    etat = 4;
                }
            }
        }
        if(cond !== null && etat !== 4 && cond.length > 2) {
            list.push(cond);
        }
        return list;
    }

    $(function ()
    {
        $('.smart-filter-help').tooltip({
            container: 'body',
            delay: 1000,
            html: true,
            placement: 'bottom',
            title: smart_filter.get_help(),
            trigger: 'hover'
        });
    })

})(app.smart_filter = {}, jQuery);
