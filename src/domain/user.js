class User {

    constructor(id, name, password, role, created_at) {
        this.id = id;
        this.name = name;
        this.password = password;
        this.role = role;
        this.created_at = created_at;
    }

}

module.exports = User   