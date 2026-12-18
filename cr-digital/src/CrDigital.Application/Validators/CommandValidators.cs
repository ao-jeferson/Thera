using CrDigital.Application.Contracts;
using FluentValidation;

namespace CrDigital.Application.Validators;

public sealed class AbrirReuniaoRequestValidator : AbstractValidator<AbrirReuniaoRequest>
{
    public AbrirReuniaoRequestValidator()
    {
        RuleFor(x => x.PlantaId).GreaterThan(0);
        RuleFor(x => x.Nivel).NotEmpty().Matches("^N[1-5]$").WithMessage("Nível deve ser N1, N2, N3, N4 ou N5.");
    }
}

public sealed class RegistrarPiapRequestValidator : AbstractValidator<RegistrarPiapRequest>
{
    public RegistrarPiapRequestValidator()
    {
        RuleFor(x => x.PlantaId).GreaterThan(0);
        RuleFor(x => x.ReuniaoId).GreaterThan(0);
        RuleFor(x => x.CriadoPorId).GreaterThan(0);
        RuleFor(x => x.Problema).NotEmpty().MinimumLength(5).MaximumLength(1000);
        RuleFor(x => x.Impacto).NotEmpty().MaximumLength(1000);
        RuleFor(x => x.AcaoImediata).NotEmpty().MaximumLength(1000);
    }
}

public sealed class OverrideKpiRequestValidator : AbstractValidator<OverrideKpiRequest>
{
    public OverrideKpiRequestValidator()
    {
        RuleFor(x => x.Justificativa).NotEmpty().MinimumLength(5).MaximumLength(500);
    }
}

public sealed class PactuarPlanoAcaoRequestValidator : AbstractValidator<PactuarPlanoAcaoRequest>
{
    public PactuarPlanoAcaoRequestValidator()
    {
        RuleFor(x => x.ReuniaoId).GreaterThan(0);
        RuleFor(x => x.PlantaId).GreaterThan(0);
        RuleFor(x => x.DonoId).GreaterThan(0);
        RuleFor(x => x.Descricao).NotEmpty().MinimumLength(5).MaximumLength(1000);
    }
}
