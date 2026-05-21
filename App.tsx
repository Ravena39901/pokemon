import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type PokemonListItem = {
  name: string;
  url: string;
};

type PokemonSummary = {
  name: string;
  url: string;
  image: string;
};

type PokemonMove = {
  name: string;
  url: string;
};

type EvolutionNode = {
  name: string;
  image: string;
  evolvesTo: EvolutionNode[];
};

type PokemonDetails = {
  id: number;
  name: string;
  image: string;
  types: string[];
  strengths: string[];
  weaknesses: string[];
  stats: { name: string; value: number }[];
  abilities: string[];
  height: number;
  weight: number;
  flavorText: string;
  pokedexNumber: number;
  evolutionNames: string[];
  evolutionChain: EvolutionNode[];
  alternateForms: { name: string; label: string; image: string; isMega: boolean }[];
  generationLocations: { generation: string; locations: string[] }[];
  encounterRegions: string[];
  encounterAreas: string[];
  bestMoves: { name: string; power: number | null; accuracy: number | null; type: string; damageClass: string }[];
  worstMoves: { name: string; power: number | null; accuracy: number | null; type: string; damageClass: string }[];
};

const POKEMON_FETCH_LIMIT = 500;
const MOVE_DETAIL_LIMIT = 18;

const TYPE_COLORS: Record<string, string> = {
  normal: '#A8A77A',
  fire: '#EE8130',
  water: '#6390F0',
  electric: '#F7D02C',
  grass: '#7AC74C',
  ice: '#96D9D6',
  fighting: '#C22E28',
  poison: '#A33EA1',
  ground: '#E2BF65',
  flying: '#A98FF3',
  psychic: '#F95587',
  bug: '#A6B91A',
  rock: '#B6A136',
  ghost: '#735797',
  dragon: '#6F35FC',
  dark: '#705746',
  steel: '#B7B7CE',
  fairy: '#D685AD',
};

function getPokemonSpriteUrl(speciesUrl: string) {
  const id = speciesUrl.split('/').filter(Boolean).pop();
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

function formatFormLabel(name: string) {
  return name
    .replace(/-/g, ' ')
    .replace(/mega /gi, 'Mega ')
    .replace(/\b(x|y)\b/gi, (match) => match.toUpperCase())
    .replace(/\b[a-z]/g, (match) => match.toUpperCase());
}

const VERSION_GROUP_GENERATION: Record<string, string> = {
  'red-blue': 'Geração I',
  yellow: 'Geração I',
  'gold-silver': 'Geração II',
  crystal: 'Geração II',
  'ruby-sapphire': 'Geração III',
  emerald: 'Geração III',
  'firered-leafgreen': 'Geração III',
  'diamond-pearl': 'Geração IV',
  platinum: 'Geração IV',
  'heartgold-soulsilver': 'Geração IV',
  'black-white': 'Geração V',
  'black-2-white-2': 'Geração V',
  'x-y': 'Geração VI',
  'omega-ruby-alpha-sapphire': 'Geração VI',
  'sun-moon': 'Geração VII',
  'ultra-sun-ultra-moon': 'Geração VII',
  'lets-gos-pikachu-lets-gos-eevee': 'Geração VII',
  'sword-shield': 'Geração VIII',
  'brilliant-diamond-shining-pearl': 'Geração VIII',
  'legends-arceus': 'Geração VIII',
  'scarlet-violet': 'Geração IX',
};

const GENERATION_ORDER = [
  'Geração I',
  'Geração II',
  'Geração III',
  'Geração IV',
  'Geração V',
  'Geração VI',
  'Geração VII',
  'Geração VIII',
  'Geração IX',
  'Outras Gerações',
];

function getPokemonGeneration(versionGroup: string) {
  return VERSION_GROUP_GENERATION[versionGroup] ?? 'Outras Gerações';
}

function getTypeColor(type: string) {
  return TYPE_COLORS[type.toLowerCase()] ?? '#777';
}

export default function App() {
  const [pokemons, setPokemons] = useState<PokemonSummary[]>([]);
  const [search, setSearch] = useState('');
  const [filtered, setFiltered] = useState<PokemonSummary[]>([]);
  const [details, setDetails] = useState<PokemonDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchPokemons() {
      try {
        const response = await fetch(`https://pokeapi.co/api/v2/pokemon?limit=${POKEMON_FETCH_LIMIT}`);
        const data: { results: PokemonListItem[] } = await response.json();

        const list = data.results.map((item) => {
          const id = item.url.split('/').filter(Boolean).pop();
          return {
            name: item.name,
            url: item.url,
            image: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
          };
        });

        setPokemons(list);
      } catch (fetchError) {
        setError('Não foi possível carregar a lista de Pokémon. Tente novamente mais tarde.');
      }
    }

    fetchPokemons();
  }, []);

  useEffect(() => {
    if (!search.trim()) {
      setFiltered([]);
      return;
    }

    const filteredList = pokemons
      .filter((pokemon) => pokemon.name.includes(search.toLowerCase()))
      .slice(0, 18);

    setFiltered(filteredList);
  }, [pokemons, search]);

  const previewPokemon = useMemo(() => {
    if (!search.trim()) return null;

    const exact = pokemons.find((pokemon) => pokemon.name === search.toLowerCase());
    return exact ?? filtered[0] ?? null;
  }, [filtered, pokemons, search]);

  async function loadPokemonDetails(name: string) {
    setLoading(true);
    setError(null);
    setDetails(null);

    try {
      const normalized = name.toLowerCase().trim();
      const pokemonResponse = await fetch(`https://pokeapi.co/api/v2/pokemon/${normalized}`);
      if (!pokemonResponse.ok) {
        throw new Error('Pokémon não encontrado');
      }

      const pokemonData: any = await pokemonResponse.json();
      const speciesResponse = await fetch(pokemonData.species.url);
      let speciesData: any = {};
      let flavorText = 'Sem descrição disponível.';
      if (speciesResponse.ok) {
        speciesData = await speciesResponse.json();
        flavorText = speciesData.flavor_text_entries
          .find((entry: any) => entry.language.name === 'en')
          ?.flavor_text.replace(/[\n\f]/g, ' ') ??
          'Sem descrição disponível.';
      }

      const evolutionNames: string[] = [];
      const evolutionChain: EvolutionNode[] = [];
      if (speciesData.evolution_chain?.url) {
        try {
          const evolutionResponse = await fetch(speciesData.evolution_chain.url);
          if (evolutionResponse.ok) {
            const evolutionData: any = await evolutionResponse.json();
            function traverseEvolution(node: any) {
              evolutionNames.push(node.species.name);
              node.evolves_to.forEach((child: any) => traverseEvolution(child));
            }
            traverseEvolution(evolutionData.chain);

            function buildEvolutionTree(node: any): EvolutionNode {
              return {
                name: node.species.name,
                image: getPokemonSpriteUrl(node.species.url),
                evolvesTo: node.evolves_to.map((child: any) => buildEvolutionTree(child)),
              };
            }

            evolutionChain.push(buildEvolutionTree(evolutionData.chain));
          }
        } catch {
          // ignore evolution chain failure and keep defaults
        }
      }

      const encounterResponse = await fetch(`https://pokeapi.co/api/v2/pokemon/${normalized}/encounters`);
      let encounterData: any[] = [];
      if (encounterResponse.ok) {
        encounterData = await encounterResponse.json();
      }
      const encounterAreas = [...new Set(encounterData.map((item) => item.location_area?.name).filter(Boolean))];

      const generationMap: Record<string, Set<string>> = {};
      encounterData.forEach((item) => {
        const locationName = item.location_area?.name;
        if (!locationName || !item.version_details) return;
        item.version_details.forEach((detail: any) => {
          if (!detail?.version_group?.name) return;
          const generation = getPokemonGeneration(detail.version_group.name);
          if (!generationMap[generation]) {
            generationMap[generation] = new Set();
          }
          generationMap[generation].add(locationName);
        });
      });

      const generationLocations = Object.entries(generationMap)
        .map(([generation, locations]) => ({
          generation,
          locations: [...locations].sort(),
        }))
        .sort((a, b) => GENERATION_ORDER.indexOf(a.generation) - GENERATION_ORDER.indexOf(b.generation));

      const uniqueAreaUrls = [...new Set(encounterData.map((item) => item.location_area?.url).filter(Boolean))].slice(0, 10);

      const encountersByRegion = await Promise.all(
        uniqueAreaUrls.map(async (url) => {
          try {
            const areaRes = await fetch(url);
            if (!areaRes.ok) return null;
            const areaData: any = await areaRes.json();
            return areaData.location?.region?.name ?? null;
          } catch {
            return null;
          }
        })
      );

      const encounterRegions = [...new Set(encountersByRegion.filter(Boolean))];

      const typeDetailsSettled = await Promise.allSettled(
        pokemonData.types.map(async (typeEntry: any) => {
          const typeRes = await fetch(typeEntry.type.url);
          if (!typeRes.ok) return null;
          const typeData: any = await typeRes.json();
          return typeData;
        })
      );

      const typeDetails = typeDetailsSettled
        .filter((result) => result.status === 'fulfilled' && result.value)
        .map((result) => (result as PromiseFulfilledResult<any>).value);

      const strengths = [...new Set(typeDetails.flatMap((typeData: any) => typeData.damage_relations?.double_damage_to?.map((type: any) => type.name) ?? []))];
      const weaknesses = [...new Set(typeDetails.flatMap((typeData: any) => typeData.damage_relations?.double_damage_from?.map((type: any) => type.name) ?? []))];

      const moveUrls = pokemonData.moves.map((moveEntry: any) => moveEntry.move.url).slice(0, MOVE_DETAIL_LIMIT);
      const moveDetailsSettled = await Promise.allSettled(
        moveUrls.map(async (url: string) => {
          const moveRes = await fetch(url);
          if (!moveRes.ok) return null;
          const moveData: any = await moveRes.json();
          return {
            name: moveData.name,
            power: moveData.power,
            accuracy: moveData.accuracy,
            type: moveData.type.name,
            damageClass: moveData.damage_class.name,
          };
        })
      );
      const moveDetails = moveDetailsSettled
        .filter((result) => result.status === 'fulfilled' && result.value)
        .map((result) => (result as PromiseFulfilledResult<any>).value);

      const validMoves = moveDetails.filter((move): move is { name: string; power: number | null; accuracy: number | null; type: string; damageClass: string } => !!move);
      const sortedByPower = [...validMoves].sort((a, b) => {
        const aPower = a.power ?? 0;
        const bPower = b.power ?? 0;
        return bPower - aPower;
      });

      const bestMoves = sortedByPower.slice(0, 5);
      const worstMoves = [...sortedByPower].reverse().slice(0, 5);

      const formDetailsSettled = await Promise.allSettled(
        (speciesData.varieties ?? [])
          .filter((variety: any) => variety.pokemon.name !== normalized)
          .map(async (variety: any) => {
            try {
              const formRes = await fetch(variety.pokemon.url);
              if (!formRes.ok) return null;
              const formData: any = await formRes.json();
              const rawLabel = variety.pokemon.name.replace(`${pokemonData.name}-`, '');
              const label = rawLabel ? formatFormLabel(rawLabel) : formatFormLabel(variety.pokemon.name);

              return {
                name: variety.pokemon.name,
                label,
                image:
                  formData.sprites.other?.['official-artwork']?.front_default ||
                  formData.sprites.front_default ||
                  getPokemonSpriteUrl(variety.pokemon.url),
                isMega: /mega/.test(variety.pokemon.name),
              };
            } catch {
              return null;
            }
          })
      );

      const alternateForms = formDetailsSettled
        .filter((result) => result.status === 'fulfilled' && result.value)
        .map((result) => (result as PromiseFulfilledResult<any>).value)
        .filter(Boolean);

      setDetails({
        id: pokemonData.id,
        name: pokemonData.name,
        image:
          pokemonData.sprites.other?.['official-artwork']?.front_default || pokemonData.sprites.front_default,
        types: pokemonData.types.map((typeEntry: any) => typeEntry.type.name),
        strengths,
        weaknesses,
        stats: pokemonData.stats.map((statEntry: any) => ({
          name: statEntry.stat.name,
          value: statEntry.base_stat,
        })),
        abilities: pokemonData.abilities.map((abilityEntry: any) => abilityEntry.ability.name),
        height: pokemonData.height,
        weight: pokemonData.weight,
        flavorText,
        pokedexNumber: pokemonData.id,
        evolutionNames,
        evolutionChain,
        alternateForms,
        generationLocations,
        encounterRegions,
        encounterAreas,
        bestMoves,
        worstMoves,
      });
    } catch (fetchError) {
      setError('Não foi possível carregar os dados do Pokémon. Verifique o nome e tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  function handleSelect(pokemon: PokemonSummary) {
    setSearch(pokemon.name);
    loadPokemonDetails(pokemon.name);
  }

  function handleSubmit() {
    if (!search.trim()) {
      setError('Digite o nome de um Pokémon válido.');
      return;
    }
    loadPokemonDetails(search);
  }

  function renderEvolutionNode(node: EvolutionNode, level = 0) {
    return (
      <View key={node.name} style={[styles.evolutionNode, { marginLeft: level * 18 }]}> 
        <View style={styles.evolutionRow}>
          <Image source={{ uri: node.image }} style={styles.evolutionImage} />
          <Text style={styles.evolutionName}>{node.name}</Text>
        </View>
        {node.evolvesTo.length > 0 && (
          <View style={styles.evolutionChildren}>
            {node.evolvesTo.map((child) => renderEvolutionNode(child, level + 1))}
          </View>
        )}
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}> 
      <StatusBar style="light" />
      <View style={styles.headerCard}>
        <Text style={styles.headerLabel}>ROTOM DEX</Text>
        <Text style={styles.headerInfo}>Digite o nome para escanear</Text>
      </View>
      <Text style={styles.title}>Busca de Pokémon</Text>
      <TextInput
        style={styles.input}
        placeholder="Digite o nome do Pokémon"
        value={search}
        onChangeText={(text) => {
          setSearch(text);
          setError(null);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor="#bbb"
      />
      <Pressable style={styles.button} onPress={handleSubmit}>
        <Text style={styles.buttonText}>Ver detalhes</Text>
      </Pressable>

      {loading && <ActivityIndicator style={styles.loader} size="large" color="#e3350d" />}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {previewPokemon ? (
        <View style={styles.previewCard}>
          <Text style={styles.previewLabel}>Pré-visualização</Text>
          <Image source={{ uri: previewPokemon.image }} style={styles.previewImage} />
          <Text style={styles.previewName}>{previewPokemon.name}</Text>
        </View>
      ) : null}

      {filtered.length > 0 ? (
        <View style={styles.suggestions}>
          <Text style={styles.subtitle}>Sugestões</Text>
          {filtered.map((pokemon) => (
            <Pressable key={pokemon.name} style={styles.suggestionItem} onPress={() => handleSelect(pokemon)}>
              <Text style={styles.suggestionText}>{pokemon.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {details ? (
        <View style={styles.detailsCard}>
          <Text style={styles.detailTitle}>{details.name.toUpperCase()}</Text>
          <Image source={{ uri: details.image }} style={styles.detailImage} />
          <Text style={styles.detailSubtitle}># {details.pokedexNumber}</Text>
          <Text style={styles.sectionTitle}>Descrição</Text>
          <Text style={styles.paragraph}>{details.flavorText}</Text>
          <Text style={styles.sectionTitle}>Tipos</Text>
          <View style={styles.badgeList}>
            {details.types.map((type) => (
              <View key={type} style={[styles.typeBadge, { backgroundColor: getTypeColor(type) }]}> 
                <Text style={styles.typeBadgeText}>{type}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.sectionTitle}>Formas alternativas</Text>
          {details.alternateForms.length ? (
            <View style={styles.formGrid}>
              {details.alternateForms.map((form) => (
                <View key={form.name} style={[styles.formCard, form.isMega ? styles.megaFormCard : styles.altFormCard]}>
                  <Image source={{ uri: form.image }} style={styles.formImage} />
                  <Text style={styles.formLabel}>{form.label}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.paragraph}>Nenhuma forma alternativa encontrada.</Text>
          )}
          <Text style={styles.sectionTitle}>Forte contra</Text>
          <View style={styles.badgeList}>
            {details.strengths.length ? details.strengths.map((type) => (
              <View key={type} style={[styles.typeBadge, { backgroundColor: getTypeColor(type) }]}> 
                <Text style={styles.typeBadgeText}>{type}</Text>
              </View>
            )) : (
              <Text style={styles.paragraph}>Nenhum tipo extra</Text>
            )}
          </View>
          <Text style={styles.sectionTitle}>Fraco contra</Text>
          {details.weaknesses.length ? (
            <View style={styles.badgeList}>
              {details.weaknesses.map((type) => (
                <View key={type} style={[styles.typeBadge, { backgroundColor: getTypeColor(type) }]}> 
                  <Text style={styles.typeBadgeText}>{type}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.paragraph}>Nenhum tipo extra</Text>
          )}
          <Text style={styles.sectionTitle}>Status</Text>
          {details.stats.map((stat) => (
            <Text key={stat.name} style={styles.paragraph}>
              {stat.name}: {stat.value}
            </Text>
          ))}
          <Text style={styles.sectionTitle}>Habilidades</Text>
          <Text style={styles.paragraph}>{details.abilities.join(', ')}</Text>
          <Text style={styles.sectionTitle}>Altura / Peso</Text>
          <Text style={styles.paragraph}>{details.height / 10} m / {details.weight / 10} kg</Text>
          <Text style={styles.sectionTitle}>Evoluções</Text>
          {details.evolutionChain.length ? details.evolutionChain.map((node) => renderEvolutionNode(node)) : <Text style={styles.paragraph}>Informação de evolução não disponível.</Text>}
          <Text style={styles.sectionTitle}>Regiões encontradas</Text>
          <Text style={styles.paragraph}>{details.encounterRegions.length ? details.encounterRegions.join(', ') : 'Dados de região não disponíveis'}</Text>
          <Text style={styles.sectionTitle}>Áreas de encontro</Text>
          <Text style={styles.paragraph}>{details.encounterAreas.length ? details.encounterAreas.join(', ') : 'Nenhuma área encontrada'}</Text>
          <Text style={styles.sectionTitle}>Melhores movimentos</Text>
          {details.bestMoves.length ? details.bestMoves.map((move) => (
            <Text key={move.name} style={styles.paragraph}>
              {move.name} ({move.type}, {move.damageClass}) - Poder: {move.power ?? '—'}
            </Text>
          )) : <Text style={styles.paragraph}>Sem movimentos disponíveis</Text>}
          <Text style={styles.sectionTitle}>Piores movimentos</Text>
          {details.worstMoves.length ? details.worstMoves.map((move) => (
            <Text key={move.name} style={styles.paragraph}>
              {move.name} ({move.type}, {move.damageClass}) - Poder: {move.power ?? '—'}
            </Text>
          )) : <Text style={styles.paragraph}>Sem movimentos disponíveis</Text>}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#13243f',
  },
  content: {
    padding: 18,
    paddingBottom: 32,
  },
  headerCard: {
    backgroundColor: '#0b244d',
    borderRadius: 24,
    padding: 18,
    borderWidth: 2,
    borderColor: '#3c6ca0',
    marginBottom: 14,
  },
  headerLabel: {
    color: '#a9d6ff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 4,
  },
  headerInfo: {
    color: '#cfdfff',
    fontSize: 13,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 12,
    color: '#d8ebff',
  },
  subtitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 14,
    marginBottom: 6,
    color: '#b8d8ff',
  },
  input: {
    backgroundColor: '#e7eeff',
    borderRadius: 16,
    padding: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#7a9ccc',
    color: '#0e2142',
  },
  button: {
    marginTop: 10,
    backgroundColor: '#2f5ea2',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#86b0ff',
  },
  buttonText: {
    color: '#eef6ff',
    fontSize: 16,
    fontWeight: '800',
  },
  loader: {
    marginTop: 18,
  },
  error: {
    color: '#ffbeb0',
    marginTop: 12,
    fontSize: 15,
  },
  previewCard: {
    backgroundColor: '#0c3c24',
    borderRadius: 18,
    padding: 14,
    marginTop: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#63b66b',
  },
  previewLabel: {
    color: '#c4f5b7',
    marginBottom: 8,
  },
  previewImage: {
    width: 140,
    height: 140,
    marginBottom: 10,
  },
  previewName: {
    fontSize: 18,
    fontWeight: '900',
    textTransform: 'capitalize',
    color: '#eff9e7',
  },
  suggestions: {
    marginTop: 16,
    backgroundColor: '#0c3c24',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#63b66b',
  },
  suggestionItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1f5d39',
  },
  suggestionText: {
    fontSize: 15,
    textTransform: 'capitalize',
    color: '#eaf7dd',
  },
  detailsCard: {
    marginTop: 18,
    backgroundColor: '#0d3f25',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#69c97c',
  },
  detailTitle: {
    fontSize: 28,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 6,
    color: '#f2ffdd',
  },
  detailSubtitle: {
    fontSize: 15,
    color: '#b6eac5',
    marginBottom: 12,
  },
  detailImage: {
    width: 200,
    height: 200,
    alignSelf: 'center',
    marginBottom: 12,
  },
  evolutionNode: {
    marginBottom: 12,
  },
  evolutionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#173f29',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#52b36a',
  },
  evolutionImage: {
    width: 54,
    height: 54,
    borderRadius: 10,
    backgroundColor: '#fff',
    marginRight: 12,
  },
  evolutionName: {
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'capitalize',
    color: '#eef8dd',
  },
  evolutionChildren: {
    marginTop: 10,
    marginLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: '#52b36a',
    paddingLeft: 10,
  },
  badgeList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
  },
  formGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  formCard: {
    width: '48%',
    backgroundColor: '#162c53',
    borderRadius: 16,
    padding: 10,
    marginBottom: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3f6ba4',
  },
  megaFormCard: {
    backgroundColor: '#3a1f4f',
    borderColor: '#8c5ecf',
  },
  altFormCard: {
    backgroundColor: '#1d365f',
    borderColor: '#5c83c0',
  },
  formImage: {
    width: 100,
    height: 100,
    marginBottom: 6,
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  formLabel: {
    color: '#e7efff',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'capitalize',
    textAlign: 'center',
  },
  typeBadge: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    marginRight: 8,
    marginBottom: 8,
  },
  typeBadgeText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 14,
    marginBottom: 6,
    color: '#d9ffbc',
  },
  paragraph: {
    color: '#e4f7d6',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 6,
    textTransform: 'capitalize',
  },
});

