
import { useState } from "react";
import { ChildrenFilters } from "@/components/admin/children/ChildrenFilters";
import { ChildrenTable } from "@/components/admin/children/ChildrenTable";
import { useChildrenData } from "@/hooks/useChildrenData";
import { useChildActions } from "@/hooks/useChildActions";
import { getGroupName } from "@/utils/schoolClassUtils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AddChildForm } from "@/components/profile/AddChildForm";
import { EditChildDialog } from "@/components/profile/dialogs/EditChildDialog";
import { DeleteChildDialog } from "@/components/profile/dialogs/DeleteChildDialog";
import { Button } from "@/components/ui/button";
import { FileText, Plus } from "lucide-react";
import { LoadingState, PageHeader } from "@/components/design";
import { exportChildrenToPdf } from "@/components/admin/children/export/childrenPdfExport";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";

const AdminChildren = () => {
  const { children, isLoading } = useChildrenData();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClass, setSelectedClass] = useState("all");
  const [selectedGroup, setSelectedGroup] = useState("all");
  const [showAddDialog, setShowAddDialog] = useState(false);
  
  const {
    editingChild,
    setEditingChild,
    deletingChild,
    setDeletingChild,
    isDeleting,
    handleDelete,
    handleSuccessfulEdit
  } = useChildActions();

  const queryClient = useQueryClient();

  const filteredChildren = children?.filter((child) => {
    const matchesSearch = 
      child.first_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      child.last_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (child.profile?.first_name?.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (child.profile?.last_name?.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesClass = selectedClass === "all" || child.school_class === selectedClass;
    const matchesGroup = selectedGroup === "all" || getGroupName(child.school_class) === selectedGroup;

    return matchesSearch && matchesClass && matchesGroup;
  });

  const handleSuccessfulAdd = () => {
    setShowAddDialog(false);
    // Refresh the data explicitly
    queryClient.invalidateQueries({ queryKey: ["admin_all_children"] });
  };

  const handleExportPdf = () => {
    if (!filteredChildren || filteredChildren.length === 0) {
      return;
    }
    
    try {
      exportChildrenToPdf(filteredChildren, {
        searchQuery,
        selectedClass,
        selectedGroup
      });
    } catch (error) {
      console.error("Erreur lors de l'export PDF:", error);
    }
  };

  const total = children?.length || 0;
  const shown = filteredChildren?.length || 0;
  const filtered = !!searchQuery || selectedClass !== "all" || selectedGroup !== "all";

  return (
    <div>
      <div className="space-y-4">
        <PageHeader
          picto="children"
          eyebrow="Familles et enfants"
          title="Enfants"
          description="Fiches enfants enregistrées par les familles. Modification et suppression impossibles tant que l'enfant a des réservations actives."
          actions={
            <>
              <Button onClick={handleExportPdf} variant="outline" size="sm" disabled={isLoading || shown === 0}>
                <FileText aria-hidden="true" />
                Export PDF
              </Button>
              <Button onClick={() => setShowAddDialog(true)} size="sm">
                <Plus aria-hidden="true" />
                Ajouter un enfant
              </Button>
            </>
          }
        />

        <Card className="overflow-hidden">
          {/* Barre d'outils : filtres + compteur */}
          <div className="flex flex-col gap-2 border-b border-border px-3 py-2.5 lg:flex-row lg:items-center lg:justify-between">
            <ChildrenFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedClass={selectedClass}
              onClassChange={setSelectedClass}
              selectedGroup={selectedGroup}
              onGroupChange={setSelectedGroup}
            />
            <p className="shrink-0 text-xs text-muted-foreground" aria-live="polite">
              <span className="rounded-sm bg-primary-subtle px-1.5 py-0.5 font-display text-[13px] font-bold text-primary-ink">{shown}</span>{" "}
              enfant{shown > 1 ? "s" : ""}
              {filtered && ` sur ${total} au total`}
            </p>
          </div>

          {isLoading ? (
            <LoadingState rows={6} className="p-3" />
          ) : (
            <ChildrenTable
              children={filteredChildren || []}
              isLoading={isLoading}
              onEdit={setEditingChild}
              onDelete={setDeletingChild}
            />
          )}
        </Card>

        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ajouter un enfant</DialogTitle>
            </DialogHeader>
            <AddChildForm
              onSuccess={handleSuccessfulAdd}
              isAdminMode={true}
            />
          </DialogContent>
        </Dialog>

        <EditChildDialog
          child={editingChild}
          onOpenChange={setEditingChild}
          onSuccess={handleSuccessfulEdit}
          isAdminMode={true}
        />

        <DeleteChildDialog
          child={deletingChild}
          onOpenChange={setDeletingChild}
          onDelete={handleDelete}
          isDeleting={isDeleting}
        />
      </div>
    </div>
  );
};

export default AdminChildren;
