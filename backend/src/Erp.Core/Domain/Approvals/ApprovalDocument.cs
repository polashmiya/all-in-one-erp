namespace Erp.Core.Domain.Approvals;

public enum ApprovalStatus
{
    Pending = 1,
    Approved = 2,
    Rejected = 3,
    Closed = 4,
    Cancelled = 5,
}

public interface ICodedRecord
{
    int Id { get; }

    string Code { get; set; }
}

public interface IApprovalDocument : ICodedRecord
{
    bool IsActive { get; set; }

    ApprovalStatus Status { get; set; }

    DateTime? ReviewedAt { get; set; }

    Guid? ReviewedById { get; set; }

    string? ReviewComment { get; set; }
}
