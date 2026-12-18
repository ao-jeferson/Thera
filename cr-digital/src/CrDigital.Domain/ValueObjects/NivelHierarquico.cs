using CrDigital.Domain.Common;

namespace CrDigital.Domain.ValueObjects;

/// <summary>
/// Nível hierárquico de governança operacional (N1 a N5).
/// </summary>
public readonly record struct NivelHierarquico : IComparable<NivelHierarquico>
{
    private static readonly Dictionary<string, (int Ordem, int TempoEsperadoSegundos, string Descricao)> Mapa = new(StringComparer.OrdinalIgnoreCase)
    {
        ["N1"] = (1, 600, "N1 - Operação de Turno e Linha"),
        ["N2"] = (2, 900, "N2 - Coordenação / Supervisão de Área"),
        ["N3"] = (3, 1200, "N3 - Gerência de Área / Manufatura"),
        ["N4"] = (4, 1800, "N4 - Gerência Geral da Planta"),
        ["N5"] = (5, 2400, "N5 - Diretoria Corporativa / Executiva")
    };

    public string Codigo { get; }
    public int Ordem { get; }
    public int TempoEsperadoSegundos { get; }
    public string Descricao { get; }

    private NivelHierarquico(string codigo, int ordem, int tempoEsperadoSegundos, string descricao)
    {
        Codigo = codigo;
        Ordem = ordem;
        TempoEsperadoSegundos = tempoEsperadoSegundos;
        Descricao = descricao;
    }

    public static NivelHierarquico Criar(string? codigo)
    {
        if (string.IsNullOrWhiteSpace(codigo))
        {
            throw new DomainException("Nível hierárquico é obrigatório.");
        }

        var normalizado = codigo.Trim().ToUpperInvariant();
        if (!Mapa.TryGetValue(normalizado, out var info))
        {
            throw new DomainException($"Nível hierárquico inválido: '{codigo}'. Valores aceitos: N1, N2, N3, N4, N5.");
        }

        return new NivelHierarquico(normalizado, info.Ordem, info.TempoEsperadoSegundos, info.Descricao);
    }

    public static bool TryParse(string? codigo, out NivelHierarquico nivel)
    {
        nivel = default;
        if (string.IsNullOrWhiteSpace(codigo))
        {
            return false;
        }

        var normalizado = codigo.Trim().ToUpperInvariant();
        if (!Mapa.TryGetValue(normalizado, out var info))
        {
            return false;
        }

        nivel = new NivelHierarquico(normalizado, info.Ordem, info.TempoEsperadoSegundos, info.Descricao);
        return true;
    }

    public bool PodeEscalonarPara(NivelHierarquico destino) => destino.Ordem > Ordem;

    public int CompareTo(NivelHierarquico other) => Ordem.CompareTo(other.Ordem);

    public override string ToString() => Codigo;
}
